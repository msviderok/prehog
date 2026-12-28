"""Local milestone 0 probe. Requires Python 3.11+ and itch.io Butler."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import html
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

ROOT = Path.home() / "Library/Application Support/Prehog/itch"
FEED = "https://itch.io/game-assets/free/tag-{tag}.xml"
LIMIT = 512 * 1024**2


def tell(stage, done, total):
    """One line for whoever watches an import. The result itself goes to stdout."""
    print(json.dumps(dict(stage=stage, done=done, total=total)), file=sys.stderr, flush=True)


def read_url(url):
    with urlopen(Request(url, headers={"User-Agent": "Prehog/0.1"}), timeout=20) as response:
        return response.read(4 * 1024**2)


def free_packs(tag):
    if tag not in ("textures", "pixel-art", "tileset", "sound-effects"):
        raise ValueError("Unsupported category")
    items = ET.fromstring(read_url(FEED.format(tag=tag))).findall("./channel/item")
    result = []
    for item in items:
        link = item.findtext("link", "")
        if item.findtext("price") != "$0.00" or not re.fullmatch(
            r"https://[a-z0-9-]+\.itch\.io/[a-z0-9-]+", link
        ):
            continue
        raw_desc = (item.findtext("description") or "").split("<img", 1)[0]
        description = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", raw_desc)).split())
        result.append(dict(
            url=link,
            title=item.findtext("plainTitle"),
            cover=item.findtext("imageurl", ""),
            description=description,
        ))
    return result


def discover(tag="textures"):
    return {item["url"]: item["title"] for item in free_packs(tag)}


def resolve(url):
    if not re.fullmatch(r"https://[a-z0-9-]+\.itch\.io/[a-z0-9-]+", url):
        raise ValueError("Expected an itch.io creator project URL")
    page = read_url(url).decode()
    match = re.search(r'data-game_id="(\d+)"', page)
    if not match:
        raise ValueError("Could not resolve itch.io project ID")
    author = re.search(r'<td>Author</td><td><a [^>]+>([^<]+)</a>', page)
    # Limit evidence to the project description, excluding user comments.
    description = page.partition('class="formatted_description user_formatted">')[2].split("</div>")[0]
    lines = html.unescape(re.sub(r"<[^>]+>", " ", description)).splitlines()
    evidence = [" ".join(line.split()) for line in lines if re.search(
        r"licen[cs]e|CC0|CC[- ]BY|attribution|public domain|commercial", line, re.I)]
    return dict(projectId=int(match[1]), source=url,
                creator=html.unescape(author[1]) if author else None,
                licenseEvidence=evidence, reviewRequired=True)


class Butler:
    def __init__(self):
        self.process = subprocess.Popen([
            ROOT / "butler" if (ROOT / "butler").exists() else "butler", "daemon", "--json",
            "--transport", "stdio", "--dbpath", ROOT / "butler.db",
            "--address", "https://itch.io", "--user-agent", "Prehog/0.1",
        ], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        self.seq = 0

    def call(self, method, on_log=None, **params):
        self.seq += 1
        message = dict(jsonrpc="2.0", id=self.seq, method=method, params=params)
        print(json.dumps(message), file=self.process.stdin, flush=True)
        for line in self.process.stdout:
            reply = json.loads(line)
            if "method" in reply:
                if "id" in reply:
                    raise ValueError(f"Needs user interaction: {reply['method']}")
                if on_log and reply["method"] == "Log":
                    on_log(reply.get("params", {}).get("message") or "")
                continue
            if reply.get("id") != self.seq:
                continue
            if "error" in reply:
                # Butler errors can include signed URLs or credentials.
                raise ValueError(f"{method} failed (RPC {reply['error']['code']})")
            return reply["result"]
        raise ValueError("Butler stopped unexpectedly")

    def close(self):
        self.process.stdin.close()
        try:
            self.process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.wait()
        self.process.stdout.close()


def watch_download(folder):
    """Butler sends no percentage, but it names every file when it gets to it, after it made them all empty."""
    done = total = 0

    def on_log(message):
        nonlocal done, total
        if "Pre-allocated" in message:
            total = sum(path.is_file() for path in folder.rglob("*"))
        elif total and message.startswith("→ ") and message.endswith(")") and not message.endswith(" dir)"):
            done = min(done + 1, total)
            tell("download", done, total)
    return on_log


def inspect_pack(folder, most=512 * 1024**2):
    images, sounds, notices = [], [], {}
    total = 0
    for count, path in enumerate(folder.rglob("*")):
        if count >= 20000:
            raise ValueError("Too many archive entries")
        if path.is_symlink() or not path.is_file() or ".itch" in path.parts:
            continue
        total += path.stat().st_size
        if total > most:
            raise ValueError(f"Extracted pack exceeds {most // 1024**2} MiB")
        name = str(path.relative_to(folder))
        ext = path.suffix.lower()
        if ext in {".wav", ".mp3", ".ogg", ".m4a", ".webm", ".flac", ".opus", ".aac",
                   ".png", ".jpg", ".jpeg", ".webp"}:
            entries = images if ext in {".png", ".jpg", ".jpeg", ".webp"} else sounds
            with path.open("rb") as f:
                entries.append(dict(file=name, sha256=hashlib.file_digest(f, "sha256").hexdigest()))
        elif re.search("licen[cs]e|readme|credits|attribution|copying", path.name, re.I):
            if len(notices) >= 128:
                raise ValueError("Too many credit files")
            with path.open("rb") as f:
                notices[name] = f.read(32768).decode(errors="replace")
    return dict(images=images, sounds=sounds, notices=notices, reviewRequired=True)


def blocked(upload):
    """Why an upload can't be imported, or None."""
    if upload.get("preorder") or upload.get("minPrice"):
        return "Not free"
    if upload.get("storage") not in ("build", "hosted") or not upload.get("size"):
        return "Hosted outside itch.io"
    if upload["storage"] == "hosted" and not upload["filename"].lower().endswith((".zip", ".rar", ".7z")):
        return "Not an archive"
    return "Too big to import" if upload["size"] > LIMIT else None


def allowed(upload):
    return not blocked(upload)


AUDIO_EXTS = {".wav", ".mp3", ".ogg", ".m4a", ".webm", ".flac", ".opus", ".aac"}
LOSSLESS_EXTS = {".wav", ".flac", ".aif", ".aiff"}
MP3_TRANSCODE_BYTES = 256 * 1024


def probe_audio(path):
    if not shutil.which("ffprobe"):
        return {}
    try:
        res = subprocess.run(
            [
                "ffprobe", "-v", "error", "-select_streams", "a:0",
                "-show_entries", "stream=sample_rate,channels:format=duration",
                "-of", "json", str(path),
            ],
            capture_output=True, text=True, timeout=15,
        )
        if res.returncode != 0:
            return {}
        parsed = json.loads(res.stdout)
        stream = (parsed.get("streams") or [{}])[0]
        meta = {}
        duration = float(parsed.get("format", {}).get("duration") or 0)
        if duration > 0:
            meta["duration"] = round(duration, 3)
        sample_rate = int(stream.get("sample_rate") or 0)
        if sample_rate > 0:
            meta["sampleRate"] = sample_rate
        channels = int(stream.get("channels") or 0)
        if channels == 1:
            meta["channels"] = "mono"
        elif channels == 2:
            meta["channels"] = "stereo"
        return meta
    except (OSError, ValueError, subprocess.SubprocessError):
        return {}


def optimize_sound(path, meta):
    ext = path.suffix.lower()
    size = path.stat().st_size
    should_transcode = ext in LOSSLESS_EXTS or (ext == ".mp3" and size > MP3_TRANSCODE_BYTES)
    if not should_transcode or not shutil.which("ffmpeg"):
        return path, meta
    duration = meta.get("duration") or 0
    channels = meta.get("channels")
    is_sfx = duration > 0 and duration < 10
    bitrate = "64k" if (is_sfx and channels == "mono") else ("96k" if is_sfx else "128k")
    dest = path.with_suffix(".webm")
    if dest.exists():
        return path, meta
    tmp = path.with_suffix(".tmp.webm")
    try:
        res = subprocess.run(
            [
                "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                "-i", str(path), "-vn", "-c:a", "libopus",
                "-b:a", bitrate, "-vbr", "on", "-ar", "48000",
                str(tmp),
            ],
            capture_output=True, timeout=60,
        )
        if res.returncode == 0 and tmp.is_file() and 0 < tmp.stat().st_size < size:
            tmp.replace(dest)
            path.unlink()
            return dest, probe_audio(dest)
    except (OSError, subprocess.SubprocessError):
        pass
    finally:
        if tmp.exists():
            tmp.unlink(missing_ok=True)
    return path, meta


def optimize_sound_pack(folder, report):
    # Remove non-audio files from extracted SFX packs and optimize lossless/bloated audio in place.
    def convert(entry):
        src = folder / entry["file"]
        if not src.resolve().is_relative_to(folder) or not src.is_file() or src.is_symlink():
            return None
        meta = probe_audio(src)
        final, meta = optimize_sound(src, meta)
        with final.open("rb") as f:
            digest = hashlib.file_digest(f, "sha256").hexdigest()
        item = dict(file=str(final.relative_to(folder)), sha256=digest, size=final.stat().st_size)
        item.update(meta)
        return item

    # Sounds that differ only in extension would become the same file, so they wait for each other.
    groups = {}
    for index, entry in enumerate(report["sounds"]):
        groups.setdefault(str(Path(entry["file"]).with_suffix("")).casefold(), []).append(index)
    converted = [None] * len(report["sounds"])

    def convert_group(indexes):
        for index in indexes:
            converted[index] = convert(report["sounds"][index])
        return len(indexes)

    done = 0
    tell("convert", done, len(converted))
    # Half of the cores, so the game and the editor stay smooth meanwhile.
    with ThreadPoolExecutor(max(1, (os.cpu_count() or 2) // 2)) as pool:
        for job in as_completed([pool.submit(convert_group, indexes) for indexes in groups.values()]):
            done += job.result()
            tell("convert", done, len(converted))
    sounds = [item for item in converted if item]
    keep_paths = {(folder / item["file"]).resolve() for item in sounds}
    for path in sorted(folder.rglob("*"), reverse=True):
        if path.is_file() and not path.is_symlink() and path.resolve() not in keep_paths:
            path.unlink(missing_ok=True)
        elif path.is_dir() and path != folder and not any(path.iterdir()):
            path.rmdir()
    report["sounds"] = sounds
    report["images"] = []
    return report


def acquire(api, game, upload, metadata, keep_images=False):
    sounds = metadata.get("tag") == "sound-effects"
    if reason := blocked(upload):
        raise ValueError(reason)
    target = ROOT / f"{game['id']}-{upload['id']}"
    if target.exists():
        raise ValueError(f"Already imported at {target}")
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        folder = Path(tmp) / "files"
        job = api.call("Install.Queue", game=game, upload=upload, noCave=True,
                       installFolder=str(folder), stagingFolder=str(Path(tmp) / "staging"),
                       ignoreInstallers=True)
        tell("download", 0, 0)
        api.call("Install.Perform", id=job["id"], stagingFolder=job["stagingFolder"],
                 on_log=watch_download(folder))
        shutil.rmtree(Path(tmp) / "staging", ignore_errors=True)
        report = inspect_pack(folder, 2 * 1024**3)
        if sounds:
            if not report["sounds"]:
                raise ValueError("No supported sounds extracted")
            if not keep_images:
                optimize_sound_pack(folder.resolve(), report)
        elif not report["images"]:
            raise ValueError("No supported images extracted")
        report.update(metadata)
        report.update(title=game["title"], account=game["url"].split("/")[2].split(".")[0],
                      uploadId=upload["id"], filename=upload["filename"], storage=upload["storage"])
        (Path(tmp) / "credits.json").write_text(json.dumps(report, indent=2))
        Path(tmp).rename(target)
        return target


def fetch_uploads(api, url, game_id):
    profiles = api.call("Profile.List")["profiles"]
    if not profiles:
        raise ValueError("No saved profile. Use --login first")
    api.call("Profile.UseSavedLogin", profileId=profiles[0]["id"])
    game = api.call("Fetch.Game", gameId=game_id, fresh=True)["game"]
    if game["url"].rstrip("/") != url or game.get("minPrice", 0) != 0 or game.get("classification") != "assets":
        raise ValueError("Could not verify free asset pack")
    uploads = api.call("Fetch.GameUploads", gameId=game_id, compatible=False, fresh=True)["uploads"]
    return game, uploads or []


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tag", choices=["textures", "pixel-art", "tileset"], default="textures")
    parser.add_argument("url", nargs="?")
    parser.add_argument("--metadata", action="store_true", help="Inspect public credit evidence only")
    parser.add_argument("--login", action="store_true", help="Read API key from stdin")
    parser.add_argument("--download", type=int, metavar="UPLOAD_ID")
    args = parser.parse_args()
    if (args.metadata or args.download is not None) and not args.url:
        parser.error("A pack URL is required")
    os.umask(0o077)
    ROOT.mkdir(parents=True, exist_ok=True)
    if not args.url and not args.login:
        for url, name in discover(args.tag).items():
            print(name, url)
        return
    if args.url:
        packs = discover(args.tag)
        if args.url not in packs:
            raise ValueError("Select a project from the selected free feed")
        metadata = resolve(args.url)
        metadata["title"] = packs[args.url]
        game_id = metadata["projectId"]
        print(json.dumps(metadata, indent=2))
        if args.metadata:
            return
    api = Butler()
    try:
        if args.login:
            import getpass
            key = getpass.getpass("itch.io API key: ") if sys.stdin.isatty() else sys.stdin.read().strip()
            api.call("Profile.LoginWithAPIKey", apiKey=key)
            print("Saved local Butler profile")
        if not args.url:
            return
        game, uploads = fetch_uploads(api, args.url, game_id)
        for upload in uploads or []:
            print(upload["id"], upload["storage"], upload["filename"], upload.get("size"))
            if args.download == upload["id"]:
                print(acquire(api, game, upload, metadata))
                return
        if args.download is not None:
            raise ValueError("Upload unavailable")
    finally:
        api.close()


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError) as error:
        sys.exit(str(error))
