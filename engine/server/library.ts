import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, realpath, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import type { Connect } from "vite";
import { fitsCrop, parseTileId, validImageHash, validPackId } from "../library-tiles";
import { slugifyRecipeName, validateRecipe } from "../src/logic/sfx-recipe";
import {
  deleteKenneyPackEntry,
  discoverKenneyAudioPacks,
  getKenneyEvidence,
  importKenneyPack,
  listKenneyCatalog,
} from "./kenney";

type ImageFile = { path: string; width: number; height: number };
const python = resolve("scripts/itch/library.py");
const pythonEnv = { HOME: homedir(), PATH: process.env.PATH };

const run = promisify(execFile);
const root = join(homedir(), "Library/Application Support/Prehog/itch");
const recipesDir = resolve(".itch-library", "recipes");
const bakedDir = resolve(".itch-library", "baked");
const manifestPath = resolve("src", "audio", "manifest.json");
const MAX_WAV_BYTES = 64 * 1024 * 1024;

function readBody(req: Connect.IncomingMessage, maxBytes: number): Promise<Buffer> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on("data", (chunk: Buffer) => {
      total += chunk.byteLength;
      if (total > maxBytes) {
        req.destroy();
        rejectBody(new Error("Payload too large"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolveBody(Buffer.concat(chunks)));
    req.on("error", rejectBody);
  });
}

async function probeAudioFile(filePath: string) {
  try {
    const { stdout } = await run(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "a:0",
        "-show_entries",
        "stream=sample_rate,channels:format=duration",
        "-of",
        "json",
        filePath,
      ],
      { timeout: 10000 },
    );
    const parsed = JSON.parse(stdout) as {
      streams?: { sample_rate?: string; channels?: number }[];
      format?: { duration?: string };
    };
    const stream = parsed.streams?.[0] ?? {};
    const duration = Number(parsed.format?.duration);
    const sampleRate = Number(stream.sample_rate);
    const channels = Number(stream.channels);
    return {
      ...(Number.isFinite(duration) && duration > 0
        ? { duration: Number(duration.toFixed(3)) }
        : {}),
      ...(Number.isFinite(sampleRate) && sampleRate > 0 ? { sampleRate } : {}),
      ...(channels === 1 || channels === 2
        ? { channels: channels === 1 ? ("mono" as const) : ("stereo" as const) }
        : {}),
    };
  } catch {
    return {};
  }
}
const formats: Record<string, string> = {
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};
const audioFormats: Record<string, string> = {
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".webm": "audio/webm",
  ".flac": "audio/flac",
  ".opus": "audio/ogg",
  ".aac": "audio/aac",
};
const loopback = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/** Takes a sound out of the manifest. The upload stays, because a version that is live can still play it. */
async function deleteProjectSound(name: string) {
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Record<string, unknown>;
  if (!Object.hasOwn(manifest, name)) throw new Error("This is not there anymore");
  const code = await readFile(resolve("src", "audio", "index.ts"), "utf8");
  if (code.split("\n").some((line) => !line.trim().startsWith("//") && line.includes(`'${name}'`)))
    throw new Error("The game uses this sound.");
  delete manifest[name];
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
}

export function libraryMiddleware(): Connect.NextHandleFunction {
  const sounds = new Map<string, { path: string }>();
  const files = new Map<string, ImageFile>();
  const sources = new Map<string, ImageFile>();
  const tiles = new Map<string, Promise<Buffer> | null>();
  let importing = false;
  /** How far the import is, as the script last told. */
  let progress: unknown = null;
  /** One at a time, they write the same files. */
  let deleting: Promise<unknown> = Promise.resolve();
  return async (req, res, next) => {
    if (!req.url?.startsWith("/engine/library/")) return next();
    const { pathname, searchParams } = new URL(req.url, "http://localhost");
    const action = pathname.slice("/engine/library/".length);
    const json = (data: unknown, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify(data));
    };
    const host = req.headers.host;
    if (
      !loopback.has(req.socket.remoteAddress ?? "") ||
      !host ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      (req.headers.origin && !["http://" + host, "https://" + host].includes(req.headers.origin)) ||
      (req.headers["sec-fetch-site"] &&
        !["same-origin", "none"].includes(req.headers["sec-fetch-site"]!))
    ) {
      return json({ error: "Local editor only" }, 403);
    }
    const image = /^(image|thumb|sound)\/([0-9a-f]{64})$/.exec(action);
    if (image && req.method === "GET") {
      const audio = image[1] === "sound";
      const file = (audio ? sounds : files).get(image[2]!);
      if (!file) return res.writeHead(404).end();
      const path = image[1] === "thumb" ? join(root, ".thumbnails", image[2] + ".webp") : file.path;
      try {
        const type = (audio ? audioFormats : formats)[extname(path).toLowerCase()];
        if (!type || (await realpath(path)) !== path) return res.writeHead(404).end();
        const bytes = await readFile(path);
        if (audio && createHash("sha256").update(bytes).digest("hex") !== image[2])
          return json({ error: "The local sound has changed." }, 409);
        res.writeHead(200, {
          "Content-Type": type,
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(bytes);
      } catch {
        res.writeHead(404).end();
      }
      return;
    }
    if (action.startsWith("tile/") && req.method === "GET") {
      const id = action.slice(5);
      const parsed = parseTileId(id);
      const file = parsed && sources.get(parsed.pack + ":" + parsed.hash);
      if (!parsed || !file || !tiles.has(id)) return res.writeHead(404).end();
      let bytes = tiles.get(id);
      if (!bytes) {
        bytes = (async () => {
          if ((await realpath(file.path)) !== file.path) throw new Error("Invalid original");
          const { x, y, size } = parsed.crop;
          const { stdout } = await run(
            "python3",
            ["-B", python, "tile", file.path, parsed.hash, String(x), String(y), String(size)],
            {
              encoding: "buffer",
              maxBuffer: 128 * 1024,
              timeout: 10000,
              env: pythonEnv,
            },
          );
          return stdout;
        })();
        tiles.set(id, bytes);
      }
      try {
        const result = await bytes;
        res.writeHead(200, {
          "Content-Type": "image/png",
          "Cache-Control": "private, max-age=31536000, immutable",
          "X-Content-Type-Options": "nosniff",
        });
        res.end(result);
      } catch {
        if (tiles.get(id) === bytes) tiles.set(id, null);
        res.writeHead(404).end();
      }
      return;
    }
    if (action === "register-tile") {
      if (req.method !== "POST" || req.headers["x-prehog-editor"] !== "1")
        return json({ error: "Invalid library request" }, 400);
      const id = searchParams.get("id") ?? "";
      const parsed = parseTileId(id);
      const file = parsed && sources.get(parsed.pack + ":" + parsed.hash);
      if (!parsed || !file || !fitsCrop(parsed.crop, file.width, file.height))
        return json({ error: "Invalid tile" }, 422);
      if (!tiles.has(id)) {
        if (tiles.size >= 2048) return json({ error: "Tile registry is full" }, 409);
        tiles.set(id, null);
      }
      return json({ id });
    }
    if (action === "recipes") {
      if (req.headers["x-prehog-editor"] !== "1")
        return json({ error: "Invalid library request" }, 400);
      try {
        if (req.method === "GET") {
          await mkdir(recipesDir, { recursive: true });
          const entries = await readdir(recipesDir);
          const list = [];
          for (const file of entries.sort()) {
            if (!file.endsWith(".json")) continue;
            try {
              const parsed = validateRecipe(
                JSON.parse(await readFile(join(recipesDir, file), "utf8")),
              );
              if (parsed) list.push(parsed);
            } catch {}
          }
          return json(list);
        }
        if (req.method === "POST") {
          const body = await readBody(req, 512 * 1024);
          const parsed = validateRecipe(JSON.parse(body.toString("utf8")));
          if (!parsed) return json({ error: "Invalid recipe payload." }, 422);
          await mkdir(recipesDir, { recursive: true });
          const target = join(recipesDir, `${parsed.name}.json`);
          await writeFile(target, JSON.stringify(parsed, null, 2) + "\n", "utf8");
          return json(parsed);
        }
        if (req.method === "DELETE") {
          const slug = slugifyRecipeName(searchParams.get("name") ?? "");
          if (!slug) return json({ error: "Invalid recipe name." }, 400);
          await unlink(join(recipesDir, `${slug}.json`)).catch(() => {});
          return json({ ok: true, name: slug });
        }
        return json({ error: "Method not allowed" }, 405);
      } catch (err) {
        return json({ error: err instanceof Error ? err.message : "Recipe error." }, 500);
      }
    }
    if (action === "bake-sfx") {
      if (req.method !== "POST" || req.headers["x-prehog-editor"] !== "1")
        return json({ error: "Invalid library request" }, 400);
      const slug = slugifyRecipeName(searchParams.get("name") ?? "");
      if (!slug) return json({ error: "Enter a valid sound name." }, 400);
      const wavPath = join(bakedDir, `${slug}.tmp.wav`);
      const webmPath = join(bakedDir, `${slug}.webm`);
      try {
        const wav = await readBody(req, MAX_WAV_BYTES);
        if (wav.byteLength < 44) return json({ error: "Empty WAV payload." }, 422);
        await mkdir(bakedDir, { recursive: true });
        await writeFile(wavPath, wav);
        await run(
          "ffmpeg",
          [
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-i",
            wavPath,
            "-vn",
            "-c:a",
            "libopus",
            "-b:a",
            "96k",
            "-vbr",
            "on",
            "-ar",
            "48000",
            webmPath,
          ],
          { timeout: 60000 },
        );
        const bytes = await readFile(webmPath);
        const sha256 = createHash("sha256").update(bytes).digest("hex");
        const meta = await probeAudioFile(webmPath);
        const filename = `${slug}.webm`;
        const token = process.env.UPLOADTHING_TOKEN;
        if (!token) {
          return json({
            ok: true,
            uploaded: false,
            name: filename,
            size: bytes.byteLength,
            localPath: `.itch-library/baked/${filename}`,
            ...meta,
            notice: "UPLOADTHING_TOKEN not set; saved WebM locally.",
          });
        }
        const { UTApi, UTFile } = await import("uploadthing/server");
        const client = new UTApi({ token, logLevel: "None" });
        const response = await client.uploadFiles(
          new UTFile([bytes], `${sha256}.webm`, { type: "audio/webm" }),
        );
        if (response.error) {
          return json({ error: response.error.message || "UploadThing upload failed." }, 502);
        }
        const { key, ufsUrl: url } = response.data;
        let manifest: Record<string, unknown> = {};
        try {
          manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Record<string, unknown>;
        } catch {}
        manifest[filename] = {
          sha256,
          key,
          url,
          size: bytes.byteLength,
          format: "webm",
          mime: "audio/webm",
          ...meta,
        };
        const sorted = Object.fromEntries(
          Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)),
        );
        await writeFile(manifestPath, JSON.stringify(sorted, null, 2) + "\n", "utf8");
        return json({
          ok: true,
          uploaded: true,
          name: filename,
          url,
          size: bytes.byteLength,
          ...meta,
        });
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : "Could not bake WebM/Opus loop." },
          500,
        );
      } finally {
        await unlink(wavPath).catch(() => {});
      }
    }
    if (action === "progress" && req.method === "GET") return json(progress);
    if (action.startsWith("kenney/")) {
      if (req.headers["x-prehog-editor"] !== "1")
        return json({ error: "Invalid library request" }, 400);
      const sub = action.slice("kenney/".length);
      if (
        !["discover", "catalog", "evidence", "import", "delete"].includes(sub) ||
        req.method !== (sub === "import" || sub === "delete" ? "POST" : "GET")
      ) {
        return json({ error: "Invalid library request" }, 400);
      }
      if (sub === "import" && importing) return json({ error: "Another import is running." }, 409);
      if (sub === "import") importing = true;
      let release: (() => void) | undefined;
      try {
        if (sub === "discover") return json(await discoverKenneyAudioPacks());
        if (sub === "catalog") return json(await listKenneyCatalog(sounds));
        if (sub === "evidence") {
          return json(await getKenneyEvidence(searchParams.get("pack") ?? ""));
        }
        if (sub === "import") {
          const slug = searchParams.get("slug") ?? "";
          progress = { stage: "download", done: 0, total: 0 };
          return json(await importKenneyPack(slug, sounds, probeAudioFile));
        }
        const before = deleting;
        deleting = new Promise<void>((done) => (release = done));
        await before;
        return json(
          await deleteKenneyPackEntry(
            searchParams.get("pack") ?? "",
            searchParams.get("path") ?? "",
          ),
        );
      } catch (err) {
        return json(
          { error: err instanceof Error ? err.message : "Kenney library request failed." },
          422,
        );
      } finally {
        release?.();
        if (sub === "import") {
          importing = false;
          progress = null;
        }
      }
    }
    if (
      ![
        "catalog",
        "discover",
        "uploads",
        "import",
        "evidence",
        "delete",
        "delete-project",
      ].includes(action) ||
      req.headers["x-prehog-editor"] !== "1" ||
      req.method !== (action === "import" || action.startsWith("delete") ? "POST" : "GET")
    )
      return json({ error: "Invalid library request" }, 400);
    if (action === "delete-project") {
      const work = deleting.then(() => deleteProjectSound(searchParams.get("name") ?? ""));
      deleting = work.catch(() => {});
      return work.then(
        () => json({ ok: true }),
        (err) => json({ error: err instanceof Error ? err.message : "Could not delete." }, 422),
      );
    }
    if (action === "import" && importing) return json({ error: "Another import is running." }, 409);
    if (action === "import") importing = true;
    let release: (() => void) | undefined;
    try {
      const keys = {
        evidence: ["tag", "url", "pack"],
        delete: ["tag", "path", "pack"],
      }[action] ?? ["tag", "url", "upload"];
      const args = keys.map((key) => searchParams.get(key) ?? "");
      if (action === "delete") {
        const before = deleting;
        deleting = new Promise<void>((done) => (release = done));
        await before;
      }
      const running = run("python3", ["-B", python, action, ...args], {
        // A big pack on a slow line takes a while, and shows how far it is.
        timeout: action === "import" ? 30 * 60000 : 180000,
        maxBuffer: 32 * 1024 * 1024,
        env: pythonEnv,
      });
      if (action === "import") {
        let rest = "";
        running.child.stderr?.on("data", (chunk: Buffer | string) => {
          const lines = (rest + String(chunk)).split("\n");
          rest = lines.pop()!;
          for (const line of lines) {
            try {
              progress = JSON.parse(line);
            } catch {}
          }
        });
      }
      const { stdout } = await running;
      const result = JSON.parse(stdout) as { error?: string };
      type Pack = {
        id: string;
        sounds?: { file: string; sha256: string }[];
        images: { file: string; sha256: string; width: number; height: number }[];
      };
      if (result.error) return json(result, 422);
      if (action === "catalog" || action === "import") {
        for (const pack of (action === "catalog" ? result : [result]) as Pack[]) {
          if (!validPackId(pack.id)) continue;
          const directory = join(root, pack.id, "files");
          for (const item of pack.sounds ?? []) {
            const path = resolve(directory, item.file);
            if (
              validImageHash(item.sha256) &&
              path.startsWith(directory + sep) &&
              audioFormats[extname(path).toLowerCase()]
            )
              sounds.set(item.sha256, { path });
          }
          for (const item of pack.images) {
            const path = resolve(directory, item.file);
            if (!validImageHash(item.sha256) || !path.startsWith(directory + sep)) continue;
            const file = { path, width: item.width, height: item.height };
            files.set(item.sha256, file);
            sources.set(pack.id + ":" + item.sha256, file);
          }
        }
      }
      json(result);
    } catch {
      json(
        {
          error: "Library request failed. Check Python 3.11+, Pillow and the local Butler profile.",
        },
        500,
      );
    } finally {
      release?.();
      if (action === "import") {
        importing = false;
        progress = null;
      }
    }
  };
}
