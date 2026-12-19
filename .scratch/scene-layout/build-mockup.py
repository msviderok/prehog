from pathlib import Path
from base64 import b64encode
import json

d = Path(__file__).resolve().parent
r = d.parents[1]
app = r / "src/routes/_authed/application/-assets"


def uri(f, t="image/png"):
    return "data:" + t + ";base64," + b64encode(f.read_bytes()).decode()


names = [
    "BG.png", "bg_town.png", "boxes.png", "c_asset_ladder.png", "c_asset_normal.png",
    "c_asset_slim.png", "c_asset_wide.png", "hog_donotcross.png", "hog_drill.png",
    "hog_noting.png", "hog_truck.png", "pilar.png", "truck_wheel.png",
]
images = {n: uri(app / n) for n in names}
images["hog"] = uri(r / "src/routes/_authed/-assets/skin_default_idle.png")
html = (
    (d / "mockup.template.html").read_text()
    .replace("/*THEME*/", (r / "engine/src/styles/theme.css").read_text())
    .replace("FONTURL", uri(r / "engine/node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2", "font/woff2"))
    .replace("/*IMAGES*/{}", json.dumps(images))
)
(d / "mockup.html").write_text(html)
print("wrote", d / "mockup.html", round(len(html) / 1024), "KiB")
