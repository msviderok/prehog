"""python3 -I build-mockup.py  -> mockup.html (self-contained; needs ffmpeg for the scene crop)"""
from pathlib import Path
from base64 import b64encode
import subprocess

d = Path(__file__).resolve().parent
a = d.parents[1] / "src/routes/_authed"


def uri(b, t="image/png"):
    return f"data:{t};base64," + b64encode(b).decode()


bg = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", str(a / "main/-assets/main_empty.png"), "-vf", "crop=1700:732:1600:0",
     "-frames:v", "1", "-q:v", "3", "-f", "image2pipe", "-c:v", "mjpeg", "-"], capture_output=True, check=True).stdout
html = (d / "mockup.template.html").read_text().replace("%BG%", uri(bg, "image/jpeg"))
for n in ("idle", "walk", "jump"):
    html = html.replace(f"%{n.upper()}%", uri((a / f"-assets/skin_spidey_{n}.png").read_bytes()))
(d / "mockup.html").write_text(html)
print("wrote", d / "mockup.html", len(html) // 1024, "KiB")
