"""python3 -I build-door-mockup.py  -> door-mockup.html (self-contained apart from fonts; needs ffmpeg)"""
from base64 import b64encode
from pathlib import Path
import subprocess

d = Path(__file__).resolve().parent
a = d.parents[1] / "src/routes/_authed"
bg = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", str(a / "main/-assets/main.png"), "-vf", "crop=1350:732:150:0",
     "-frames:v", "1", "-q:v", "2", "-f", "image2pipe", "-c:v", "mjpeg", "-"], capture_output=True, check=True).stdout
uri = lambda b, t: f"data:image/{t};base64," + b64encode(b).decode()
html = (d / "door-mockup.template.html").read_text().replace("%BG%", uri(bg, "jpeg"))
for n in ("idle", "walk"):
    html = html.replace(f"%{n.upper()}%", uri((a / f"-assets/skin_default_{n}.png").read_bytes(), "png"))
(d / "door-mockup.html").write_text(html)
print("wrote", d / "door-mockup.html", len(html) // 1024, "KiB")
