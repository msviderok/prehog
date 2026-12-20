"""python3 -I build-mockup.py  -> mockup.html (self-contained; needs ffmpeg)"""
from pathlib import Path
from base64 import b64encode
import subprocess

d = Path(__file__).resolve().parent
a = d.parents[1] / "src/routes/_authed"
main = str(a / "main/-assets/main.png")


def uri(b, t="image/png"):
    return f"data:{t};base64," + b64encode(b).decode()


def crop(vf, codec="mjpeg"):
    return subprocess.run(
        ["ffmpeg", "-v", "error", "-i", main, "-vf", vf, "-frames:v", "1", "-q:v", "3", "-f", "image2pipe", "-c:v", codec, "-"],
        capture_output=True, check=True).stdout


html = (d / "mockup.template.html").read_text()
html = html.replace("%BG%", uri(crop("crop=1350:732:150:0"), "image/jpeg"))
html = html.replace("%HAWG%", uri(crop("crop=190:190:722:318", "png"), "image/png"))
for n in ("idle", "walk"):
    html = html.replace(f"%{n.upper()}%", uri((a / f"-assets/skin_default_{n}.png").read_bytes()))
ext = "\n".join(f.read_text() for f in sorted(d.glob("signs-*.js")))
html = html.replace("%EXT_SIGNS%", ext)
import sys
out = Path(sys.argv[1]) if len(sys.argv) > 1 else d / "mockup.html"
out.write_text(html)
print("wrote", out, len(html) // 1024, "KiB")
