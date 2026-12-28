"""Local milestone 0 probe. Requires Python 3.11+ and itch.io Butler."""
import argparse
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
LIMIT = 64 * 1024**2


def read_url(url):
    with urlopen(Request(url, headers={"User-Agent": "Prehog/0.1"}), timeout=20) as response:
        return response.read(4 * 1024**2)


def free_packs(tag):
    if tag not in ("textures", "pixel-art", "tileset", "sound-effects"):
        raise ValueError("Unsupported category")
    items = ET.fromstring(read_url(FEED.format(tag=tag))).findall("./channel/item")
    return [dict(url=item.findtext("link"), title=item.findtext("plainTitle"),
                 cover=item.findtext("imageurl", "")) for item in items
            if item.findtext("price") == "$0.00" and
            re.fullmatch(r"https://[a-z0-9-]+\.itch\.io/[a-z0-9-]+", item.findtext("link", ""))]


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

    def call(self, method, **params):
        self.seq += 1
        message = dict(jsonrpc="2.0", id=self.seq, method=method, params=params)
        print(json.dumps(message), file=self.process.stdin, flush=True)
        for line in self.process.stdout:
            reply = json.loads(line)
            if "method" in reply:
                if "id" in reply:
                    raise ValueError(f"Needs user interaction: {reply['method']}")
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


def inspect_pack(folder):
    images, sounds, notices = [], [], {}
    total = 0
    for count, path in enumerate(folder.rglob("*")):
        if count >= 20000:
            raise ValueError("Too many archive entries")
        if path.is_symlink() or not path.is_file() or ".itch" in path.parts:
            continue
        total += path.stat().st_size
        if total > 512 * 1024**2:
            raise ValueError("Extracted pack exceeds 512 MiB")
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


def allowed(upload):
    return (not upload.get("preorder") and not upload.get("minPrice") and 0 < upload.get("size", 0) <= LIMIT and
            (upload.get("storage") == "build" or
             (upload.get("storage") == "hosted" and upload["filename"].lower().endswith(".zip"))))


def acquire(api, game, upload, metadata):
    if not allowed(upload):
        raise ValueError("Expected a hosted ZIP or Butler build up to 64 MiB")
    target = ROOT / f"{game['id']}-{upload['id']}"
    if target.exists():
        raise ValueError(f"Already imported at {target}")
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        folder = Path(tmp) / "files"
        job = api.call("Install.Queue", game=game, upload=upload, noCave=True,
                       installFolder=str(folder), stagingFolder=str(Path(tmp) / "staging"),
                       ignoreInstallers=True)
        api.call("Install.Perform", id=job["id"], stagingFolder=job["stagingFolder"])
        shutil.rmtree(Path(tmp) / "staging", ignore_errors=True)
        report = inspect_pack(folder)
        if metadata.get("tag") == "sound-effects":
            if not report["sounds"]:
                raise ValueError("No supported sounds extracted")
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
