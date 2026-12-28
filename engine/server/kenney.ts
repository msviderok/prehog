import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import {
  KENNEY_AUDIO_URL,
  KENNEY_LICENSE,
  parseKenneyAudioListing,
  parseKenneyDownloadId,
  parseKenneyPackTitle,
  validKenneySlug,
  type KenneyPack,
} from "../src/logic/kenney";

const run = promisify(execFile);
const kenneyRoot = join(homedir(), "Library/Application Support/Prehog/kenney");
const MAX_ZIP_BYTES = 128 * 1024 * 1024;
const USER_AGENT = "Mozilla/5.0 Prehog/1.0";
const CACHE_TTL_MS = 10 * 60 * 1000;

export type KenneyAudioMeta = {
  duration?: number;
  sampleRate?: number;
  channels?: "mono" | "stereo";
};

export type KenneyFileEntry = KenneyAudioMeta & {
  file: string;
  sha256: string;
  size: number;
};

export type KenneyCatalogPack = {
  id: string;
  title: string;
  source: string;
  creator: string;
  license: string;
  sounds: KenneyFileEntry[];
};

const AUDIO_EXTS = new Set([".wav", ".ogg", ".mp3", ".m4a", ".webm", ".flac", ".opus", ".aac"]);

let cachedFeed: { at: number; packs: KenneyPack[] } | null = null;

async function fetchText(url: string, headers: Record<string, string> = {}): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, ...headers },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Kenney request failed (${response.status}).`);
  return response.text();
}

export async function discoverKenneyAudioPacks(): Promise<KenneyPack[]> {
  if (cachedFeed && Date.now() - cachedFeed.at < CACHE_TTL_MS) {
    return cachedFeed.packs;
  }
  const html = await fetchText(KENNEY_AUDIO_URL);
  const packs = parseKenneyAudioListing(html);
  if (!packs.length) throw new Error("No audio packs found on Kenney.");
  cachedFeed = { at: Date.now(), packs };
  return packs;
}

export function registerKenneyPackSounds(
  pack: KenneyCatalogPack,
  sounds: Map<string, { path: string }>,
): void {
  const slug = pack.id.replace(/^kenney:/, "");
  if (!validKenneySlug(slug)) return;
  const directory = join(kenneyRoot, slug, "files");
  for (const item of pack.sounds) {
    const filePath = resolve(directory, item.file);
    if (
      /^[0-9a-f]{64}$/.test(item.sha256) &&
      filePath.startsWith(directory + sep) &&
      AUDIO_EXTS.has(extname(filePath).toLowerCase())
    ) {
      sounds.set(item.sha256, { path: filePath });
    }
  }
}

export async function listKenneyCatalog(
  sounds: Map<string, { path: string }>,
): Promise<KenneyCatalogPack[]> {
  let entries: string[];
  try {
    entries = await readdir(kenneyRoot);
  } catch {
    return [];
  }
  const list: KenneyCatalogPack[] = [];
  for (const slug of entries.sort()) {
    if (!validKenneySlug(slug)) continue;
    try {
      const pack = JSON.parse(
        await readFile(join(kenneyRoot, slug, "catalog.json"), "utf8"),
      ) as KenneyCatalogPack;
      if (!pack || !Array.isArray(pack.sounds) || !pack.sounds.length) continue;
      registerKenneyPackSounds(pack, sounds);
      list.push(pack);
    } catch {}
  }
  return list;
}

async function extractZipSafely(zipPath: string, outDir: string): Promise<string[]> {
  const script = `
import json, pathlib, sys, zipfile
zip_path = pathlib.Path(sys.argv[1])
out_dir = pathlib.Path(sys.argv[2]).resolve()
exts = {".wav", ".ogg", ".mp3", ".m4a", ".webm", ".flac", ".opus", ".aac", ".txt"}
extracted = []
total = 0
with zipfile.ZipFile(zip_path, "r") as zf:
    for info in zf.infolist():
        if info.is_dir():
            continue
        # Skip symlinks inside archives
        if (info.external_attr >> 16) & 0o170000 == 0o120000:
            continue
        rel = pathlib.PurePosixPath(info.filename)
        if rel.is_absolute() or ".." in rel.parts or not rel.parts:
            continue
        if rel.suffix.lower() not in exts:
            continue
        total += info.file_size
        if total > 256 * 1024 * 1024:
            raise ValueError("Archive too large")
        target = (out_dir / rel.as_posix()).resolve()
        if not target.is_relative_to(out_dir):
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        with zf.open(info, "r") as src, open(target, "wb") as dst:
            dst.write(src.read())
        extracted.append(rel.as_posix())
print(json.dumps(extracted))
`;
  const { stdout } = await run("python3", ["-c", script, zipPath, outDir], {
    timeout: 60000,
    maxBuffer: 8 * 1024 * 1024,
  });
  return JSON.parse(stdout) as string[];
}

export async function importKenneyPack(
  slug: string,
  sounds: Map<string, { path: string }>,
  probeAudioFile: (filePath: string) => Promise<KenneyAudioMeta>,
): Promise<KenneyCatalogPack> {
  if (!validKenneySlug(slug)) throw new Error("Invalid Kenney pack slug.");
  const pageUrl = `https://kenney.nl/assets/${slug}`;
  const html = await fetchText(pageUrl);
  const downloadId = parseKenneyDownloadId(html);
  if (!downloadId) throw new Error("Could not find download link on Kenney page.");
  const title = parseKenneyPackTitle(html, slug);

  const linkJson = await fetchText(`https://kenney.nl/download-link/${downloadId}`, {
    Referer: pageUrl,
    Origin: "https://kenney.nl",
  });
  const parsed = JSON.parse(linkJson) as { url?: string; error?: string };
  if (!parsed.url) throw new Error(parsed.error || "Kenney did not return a download URL.");
  const downloadUrl = new URL(parsed.url);
  if (downloadUrl.protocol !== "https:" || downloadUrl.hostname !== "kenney.nl") {
    throw new Error("Unexpected Kenney download host.");
  }

  const zipResponse = await fetch(downloadUrl.href, {
    headers: { "User-Agent": USER_AGENT, Referer: pageUrl },
    signal: AbortSignal.timeout(120000),
  });
  if (!zipResponse.ok) throw new Error(`Download failed (${zipResponse.status}).`);
  const zipBytes = Buffer.from(await zipResponse.arrayBuffer());
  if (zipBytes.byteLength > MAX_ZIP_BYTES) throw new Error("Kenney pack archive is too large.");

  const packDir = join(kenneyRoot, slug);
  const filesDir = join(packDir, "files");
  const zipPath = join(packDir, ".download.zip");
  await rm(packDir, { recursive: true, force: true });
  await mkdir(filesDir, { recursive: true });
  await writeFile(zipPath, zipBytes);

  try {
    const extracted = await extractZipSafely(zipPath, filesDir);
    const notices: Record<string, string> = {};
    const entries: KenneyFileEntry[] = [];
    for (const rel of extracted.sort()) {
      const full = join(filesDir, rel);
      const ext = extname(rel).toLowerCase();
      if (ext === ".txt") {
        if (/license/i.test(rel)) {
          try {
            notices[rel] = (await readFile(full, "utf8")).slice(0, 32768);
          } catch {}
        }
        continue;
      }
      if (!AUDIO_EXTS.has(ext)) continue;
      const bytes = await readFile(full);
      const sha256 = createHash("sha256").update(bytes).digest("hex");
      const meta = await probeAudioFile(full);
      entries.push({
        file: rel,
        sha256,
        size: bytes.byteLength,
        ...meta,
      });
    }
    if (!entries.length) throw new Error("No supported audio files found in this Kenney pack.");
    const catalog: KenneyCatalogPack = {
      id: `kenney:${slug}`,
      title,
      source: pageUrl,
      creator: "Kenney",
      license: KENNEY_LICENSE,
      sounds: entries,
    };
    const credits = {
      title,
      creator: "Kenney",
      source: pageUrl,
      licenseEvidence: [KENNEY_LICENSE],
      notices,
    };
    await writeFile(join(packDir, "credits.json"), JSON.stringify(credits, null, 2) + "\n", "utf8");
    await writeFile(join(packDir, "catalog.json"), JSON.stringify(catalog, null, 2) + "\n", "utf8");
    registerKenneyPackSounds(catalog, sounds);
    return catalog;
  } finally {
    await unlink(zipPath).catch(() => {});
  }
}

export async function deleteKenneyPackEntry(
  slug: string,
  relPath: string,
): Promise<KenneyCatalogPack> {
  if (!validKenneySlug(slug)) throw new Error("Invalid Kenney pack slug.");
  const packDir = join(kenneyRoot, slug);
  const catalogPath = join(packDir, "catalog.json");
  const pack = JSON.parse(await readFile(catalogPath, "utf8")) as KenneyCatalogPack;
  if (!relPath) {
    await rm(packDir, { recursive: true, force: true });
    return { ...pack, sounds: [] };
  }
  const filesDir = join(packDir, "files");
  const target = resolve(filesDir, relPath);
  if (!target.startsWith(filesDir + sep)) throw new Error("Invalid path.");
  await rm(target, { recursive: true, force: true });
  const remaining = pack.sounds.filter(
    (item) => item.file !== relPath && !item.file.startsWith(relPath + "/"),
  );
  if (!remaining.length) {
    await rm(packDir, { recursive: true, force: true });
    return { ...pack, sounds: [] };
  }
  const updated: KenneyCatalogPack = { ...pack, sounds: remaining };
  await writeFile(catalogPath, JSON.stringify(updated, null, 2) + "\n", "utf8");
  return updated;
}

export async function getKenneyEvidence(slug: string) {
  if (!validKenneySlug(slug)) throw new Error("Invalid Kenney pack slug.");
  const creditsPath = join(kenneyRoot, slug, "credits.json");
  const report = JSON.parse(await readFile(creditsPath, "utf8")) as {
    licenseEvidence?: string[];
    notices?: Record<string, string>;
  };
  const lines = report.licenseEvidence ?? [KENNEY_LICENSE];
  const notices = report.notices ?? {};
  return {
    revision: createHash("sha256").update(JSON.stringify(report)).digest("hex"),
    licenseEvidence: lines.slice(0, 32),
    notices: Object.entries(notices)
      .slice(0, 16)
      .map(([name, text]) => ({ name: name.slice(0, 512), text: text.slice(0, 32768) })),
    truncated: false,
  };
}
