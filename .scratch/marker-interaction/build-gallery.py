"""python3 -I build-gallery.py [out.html] -> gallery.html (self-contained; needs ffmpeg)"""
from pathlib import Path
from base64 import b64encode
import subprocess, sys

d = Path(__file__).resolve().parent
a = d.parents[1] / "src/routes/_authed/main/-assets"


def uri(b, t):
    return f"data:{t};base64," + b64encode(b).decode()


def ff(src, vf, fmt="png"):
    codec = "png" if fmt == "png" else "mjpeg"
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", str(src), "-vf", vf, "-frames:v", "1", "-q:v", "3",
                          "-f", "image2pipe", "-c:v", codec, "-"], capture_output=True, check=True).stdout
    return uri(out, "image/png" if fmt == "png" else "image/jpeg")


IMG = {
    # buildings (scaled down; scene art untouched)
    "B_EXPERIENCE": ff(a / "main.png", "crop=790:580:215:0,scale=560:-1", "jpg"),
    "B_APPLICATION": ff(a / "application.png", "scale=560:-1"),
    "B_CAFE": ff(a / "personal.png", "scale=560:-1"),
    "B_WARDROBE": ff(a / "building_3.png", "scale=450:-1"),
    "B_WARDROBE2": ff(a / "building_5.png", "scale=420:-1"),
    "B_DRAWBOARD": ff(a / "building_1.png", "scale=560:-1"),
    "B_LASTDOOR": ff(a / "building_4.png", "scale=420:-1"),
    # portraits
    "P_SHOPKEEPER": ff(a / "main.png", "crop=190:190:722:318"),
    "P_CLERK": ff(a / "application.png", "crop=200:200:510:280"),
    "P_BARISTA": ff(a / "personal.png", "crop=200:200:380:260"),
    "P_HAWG": ff(a / "experience.png", "crop=230:230:20:20"),
    "P_PET": ff(a / "pet.png", "crop=230:230:20:10"),
    "P_TABLE": ff(a / "temp1_with_table.png", "crop=200:200:12:10"),
    "P_DJ": ff(a / "temp2.png", "crop=240:240:50:20"),
    # npc full art
    "N_HAWG": ff(a / "experience.png", "scale=-1:300"),
    "N_PET": ff(a / "pet.png", "scale=-1:300"),
    "N_TABLE": ff(a / "temp1_with_table.png", "scale=-1:300"),
    "N_DJ": ff(a / "temp2.png", "scale=-1:300"),
    # helpers (user-supplied art)
    "H_PLACARD": ff(d / "helper_placard.png", "crop=560:640:290:220,scale=280:-1"),
    "H_TEACHER": ff(d / "helper_teacher.jpg", "crop=1300:770:470:30,scale=520:-1", "jpg"),
    "H_PAINTER": ff(d / "helper_painter.png", "crop=780:600:130:340,scale=390:-1"),
}

html = (d / "gallery.template.html").read_text()
html = html.replace("%SIGNS_CODEX%", (d / "signs-codex.js").read_text())
for k, v in IMG.items():
    html = html.replace(f"%{k}%", v)
out = Path(sys.argv[1]) if len(sys.argv) > 1 else d / "gallery.html"
out.write_text(html)
print("wrote", out, len(html) // 1024, "KiB")
