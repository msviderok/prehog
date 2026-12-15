import { assets } from "@/routeAssets.gen";
function image({ src, size }: { src: string; size: { width: number; height: number } }) {
  return { src, width: size.width, height: size.height };
}
export const HALL_ASSETS = {
  wall: image(assets["/_authed/tour/"]["Plaster_08-256x256.png"]),
  wood: image(assets["/_authed/tour/"]["Wood_13-256x256.png"]),
  dirt: image(assets["/_authed/tour/"]["Dirt_05-128x128.png"]),
  plank: image(assets["/_authed/tour/"]["Wood_07-256x256.png"]),
  beam: image(assets["/_authed/application/"]["pilar.png"]),
  evo: image(assets["/_authed/tour/"]["evolution.png"]),
  walk: image(assets["/_authed/"]["skin_default_walk.png"]),
  idle: image(assets["/_authed/"]["skin_default_idle.png"]),
  jump: image(assets["/_authed/"]["skin_default_jump.png"]),
  dwalk: image(assets["/_authed/"]["skin_dyno_walk.png"]),
  didle: image(assets["/_authed/"]["skin_dyno_idle.png"]),
  djump: image(assets["/_authed/"]["skin_dyno_jump.png"]),
  belayer: image(assets["/_authed/personal/"]["belayer.webp"]),
  bookhead: image(assets["/_authed/personal/"]["bookhead.webp"]),
  cactus: image(assets["/_authed/personal/"]["cactus.webp"]),
  car: image(assets["/_authed/personal/"]["car.webp"]),
  conspiracy: image(assets["/_authed/personal/"]["conspiracy.webp"]),
  holds: image(assets["/_authed/personal/"]["holds.webp"]),
  hoops: image(assets["/_authed/personal/"]["hoops.webp"]),
  popcorn: image(assets["/_authed/personal/"]["popcorn.webp"]),
  reader: image(assets["/_authed/personal/"]["reader.webp"]),
  rocket: image(assets["/_authed/personal/"]["rocket.webp"]),
  roper: image(assets["/_authed/personal/"]["roper.webp"]),
  scientist: image(assets["/_authed/personal/"]["scientist.webp"]),
  swing: image(assets["/_authed/personal/"]["swing.webp"]),
  tape0: image(assets["/_authed/personal/"]["tape0.webp"]),
  tape1: image(assets["/_authed/personal/"]["tape1.webp"]),
  tape2: image(assets["/_authed/personal/"]["tape2.webp"]),
  tape3: image(assets["/_authed/personal/"]["tape3.webp"]),
  tape4: image(assets["/_authed/personal/"]["tape4.webp"]),
  teacher: image(assets["/_authed/personal/"]["teacher.webp"]),
  tv: image(assets["/_authed/personal/"]["tv.webp"]),
};
export type AssetKey = keyof typeof HALL_ASSETS;
