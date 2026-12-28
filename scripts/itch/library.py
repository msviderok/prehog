"""JSON boundary between the dev editor and the local Butler profile."""
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile

import probe


def index_pack(pack):
    from PIL import Image
    report = json.loads((pack / "credits.json").read_text())
    if (pack / "files").is_symlink():
        raise ValueError("Invalid pack folder")
    folder = (pack / "files").resolve()
    thumbs = probe.ROOT / ".thumbnails"
    thumbs.mkdir(exist_ok=True)
    indexed = {}
    for entry in report["images"]:
        digest = entry["sha256"]
        if digest in indexed or not re.fullmatch("[0-9a-f]{64}", digest):
            continue
        path = folder / entry["file"]
        if not path.resolve().is_relative_to(folder) or not path.is_file():
            continue
        try:
            with Image.open(path, formats=["PNG", "JPEG", "WEBP"]) as image:
                if image.width * image.height > 16777216:
                    continue
                width, height = image.size
                dest = thumbs / (digest + ".webp")
                if not dest.exists():
                    image.thumbnail((112, 112))
                    image.save(dest, "WEBP", quality=85)
                indexed[digest] = dict(**entry, width=width, height=height)
        except (OSError, Image.DecompressionBombError):
            continue
    if not indexed:
        raise ValueError("No compatible image files in this upload")
    catalog = {k: report.get(k) for k in ("title", "creator", "source", "filename", "uploadId")}
    catalog.update(id=pack.name, images=list(indexed.values()))
    with NamedTemporaryFile("w", dir=pack, delete=False) as tmp:
        json.dump(catalog, tmp)
    Path(tmp.name).replace(pack / "catalog.json")
    return catalog


def catalog():
    result = []
    for pack in sorted(probe.ROOT.iterdir()):
        if not re.fullmatch(r"\d+-\d+", pack.name) or pack.is_symlink():
            continue
        cache = pack / "catalog.json"
        if cache.is_file():
            result.append(json.loads(cache.read_text()))
        elif (pack / "credits.json").is_file():
            try:
                result.append(index_pack(pack))
            except ValueError:
                continue
    return result


def relative_file(name):
    return isinstance(name, str) and name and not Path(name).is_absolute() and ".." not in Path(name).parts


def public_pack(pack):
    source = pack.get("source")
    fields = {key: pack.get(key) for key in ("id", "creator", "title", "filename", "uploadId")}
    fields["source"] = source if isinstance(source, str) and re.fullmatch(
        r"https://[a-z0-9-]+\.itch\.io/[a-z0-9-]+/?", source
    ) else None
    fields["images"] = [
        {key: item[key] for key in ("file", "sha256", "width", "height")} for item in pack["images"]
        if relative_file(item["file"])
    ]
    return fields


def credit_evidence(pack_id):
    if not re.fullmatch(r"[0-9]{1,16}-[0-9]{1,16}", pack_id):
        raise ValueError("Invalid pack ID")
    pack = probe.ROOT / pack_id
    path = pack / "credits.json"
    if pack.is_symlink() or path.is_symlink() or not path.is_file():
        raise ValueError("Credit evidence unavailable")
    if path.stat().st_size > 16 * 1024**2:
        raise ValueError("Credit evidence unavailable")
    report = json.loads(path.read_text())
    lines = report.get("licenseEvidence", [])
    notices = report.get("notices", {})
    if (not isinstance(lines, list) or not all(isinstance(line, str) for line in lines) or
            not isinstance(notices, dict) or not all(isinstance(text, str) for text in notices.values())):
        raise ValueError("Credit evidence unavailable")
    relevant = {key: report.get(key) for key in ("title", "creator", "source", "uploadId")}
    relevant.update(licenseEvidence=lines, notices=notices)
    revision = hashlib.sha256(json.dumps(relevant, sort_keys=True).encode()).hexdigest()
    private_names = any(not relative_file(name) for name in notices)
    return dict(
        revision=revision,
        licenseEvidence=[line[:2048] for line in lines[:32]],
        notices=[dict(name=name[:512], text=text[:32768])
                 for name, text in list(notices.items())[:16] if relative_file(name)],
        truncated=(private_names or len(lines) > 32 or len(notices) > 16 or any(len(line) > 2048 for line in lines)
                   or any(len(name) > 512 or len(text) >= 32768 for name, text in notices.items())),
    )


def write_tile(path, digest, x, y, size, output):
    from PIL import Image, ImageOps
    x, y, size = int(x), int(y), int(size)
    with open(path, "rb") as original:
        if hashlib.file_digest(original, "sha256").hexdigest() != digest:
            raise ValueError("Original image changed")
        original.seek(0)
        with Image.open(original, formats=["PNG", "JPEG", "WEBP"]) as source:
            if source.width * source.height > 16777216:
                raise ValueError("Invalid original size")
            image = ImageOps.exif_transpose(source)
        if (size not in (16, 32, 64) or x < 0 or y < 0 or x % size or y % size or
                x + size > image.width or y + size > image.height or image.width * image.height > 16777216):
            raise ValueError("Invalid tile bounds")
        profile = image.info.get("icc_profile") if image.mode in ("RGB", "RGBA") else None
        image.crop((x, y, x + size, y + size)).convert("RGBA").save(output, "PNG", icc_profile=profile)


def sound_pack(pack):
    report = json.loads((pack / "credits.json").read_text())
    sounds = []
    for item in report.get("sounds", []):
        if not (relative_file(item["file"]) and re.fullmatch("[a-f0-9]{64}", item["sha256"])):
            continue
        entry = dict(file=item["file"], sha256=item["sha256"])
        for key in ("size", "duration", "sampleRate", "channels"):
            if key in item and item[key] is not None:
                entry[key] = item[key]
        sounds.append(entry)
    if not sounds:
        return None
    result = public_pack(dict(report, id=pack.name, images=[]))
    result["sounds"] = sounds
    return result


def request(action, tag, url, selected):
    audio = tag == "sound-effects"
    if action == "catalog" and audio:
        return [entry for pack in sorted(probe.ROOT.iterdir())
                if re.fullmatch(r"\d+-\d+", pack.name) and not pack.is_symlink()
                and (pack / "credits.json").is_file() and (entry := sound_pack(pack))]
    if action == "catalog":
        return [public_pack(pack) for pack in catalog()]
    if action == "evidence":
        return credit_evidence(selected)
    if action == "discover":
        return probe.free_packs(tag)
    if action not in ("uploads", "import") or (not audio and url not in probe.discover(tag)):
        raise ValueError("Select a project from the current free feed")
    metadata = probe.resolve(url)
    api = probe.Butler()
    try:
        game, uploads = probe.fetch_uploads(api, url, metadata["projectId"])
        eligible = [u for u in uploads if probe.allowed(u)]
        if action == "uploads":
            return [dict(id=u["id"], filename=u["filename"], size=u["size"]) for u in eligible]
        upload = next((u for u in eligible if str(u["id"]) == selected), None)
        if not upload:
            raise ValueError("This upload is unavailable or exceeds 64 MiB")
        target = probe.ROOT / f"{game['id']}-{upload['id']}"
        if not target.exists():
            metadata["tag"] = tag
            target = probe.acquire(api, game, upload, metadata)
        if audio:
            entry = sound_pack(target)
            if not entry:
                raise ValueError("No supported sounds in this upload")
            return entry
        return public_pack(index_pack(target))
    finally:
        api.close()


if __name__ == "__main__":
    os.umask(0o077)
    if sys.argv[1:2] == ["tile"]:
        write_tile(*sys.argv[2:], sys.stdout.buffer)
        sys.exit(0)
    probe.ROOT.mkdir(parents=True, exist_ok=True)
    try:
        print(json.dumps(request(*sys.argv[1:])))
    except ValueError as error:
        print(json.dumps(dict(error=str(error))))
    except (OSError, KeyError, ImportError):
        print(json.dumps(dict(error="Check the local Butler installation, Pillow and network connection.")))
