"""python3 -I build-mockup.py  -> mockup.html (self-contained apart from fonts; needs ffmpeg)"""
from base64 import b64encode
from pathlib import Path
import subprocess

d = Path(__file__).resolve().parent
r = d.parents[1] / "src/routes"
street = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", str(r / "_authed/main/-assets/main_v2.png"), "-vf", "crop=1700:732:760:0",
     "-frames:v", "1", "-q:v", "4", "-f", "image2pipe", "-c:v", "mjpeg", "-"], capture_output=True, check=True).stdout
uri = lambda b, t: f"data:image/{t};base64," + b64encode(b).decode()
html = (d / "mockup.template.html").read_text()
for k, v in {
    "STREET": uri(street, "jpeg"),
    "WALK": uri((r / "_authed/-assets/skin_default_walk.png").read_bytes(), "png"),
    "WAVE": uri((r / "_authed/-assets/skin_default_wave.png").read_bytes(), "png"),
    "PATTERN": uri((r / "-assets/bg_pattern.png").read_bytes(), "png"),
}.items():
    html = html.replace(f"%{k}%", v)
(d / "mockup.html").write_text(html)
print("wrote", d / "mockup.html", len(html) // 1024, "KiB")
