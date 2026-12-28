import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { promisify } from "node:util";
import type { Connect } from "vite";
import { fitsCrop, parseTileId, validImageHash, validPackId } from "../library-tiles";

type ImageFile = { path: string; width: number; height: number };
const python = resolve("scripts/itch/library.py");
const pythonEnv = { HOME: homedir(), PATH: process.env.PATH };

const run = promisify(execFile);
const root = join(homedir(), "Library/Application Support/Prehog/itch");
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

export function libraryMiddleware(): Connect.NextHandleFunction {
  const sounds = new Map<string, { path: string }>();
  const files = new Map<string, ImageFile>();
  const sources = new Map<string, ImageFile>();
  const tiles = new Map<string, Promise<Buffer> | null>();
  let importing = false;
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
    if (
      !["catalog", "discover", "uploads", "import", "evidence"].includes(action) ||
      req.headers["x-prehog-editor"] !== "1" ||
      req.method !== (action === "import" ? "POST" : "GET")
    )
      return json({ error: "Invalid library request" }, 400);
    if (action === "import" && importing) return json({ error: "Another import is running." }, 409);
    if (action === "import") importing = true;
    try {
      const args = ["tag", "url", action === "evidence" ? "pack" : "upload"].map(
        (key) => searchParams.get(key) ?? "",
      );
      const { stdout } = await run("python3", ["-B", python, action, ...args], {
        timeout: 180000,
        maxBuffer: 32 * 1024 * 1024,
        env: pythonEnv,
      });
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
      if (action === "import") importing = false;
    }
  };
}
