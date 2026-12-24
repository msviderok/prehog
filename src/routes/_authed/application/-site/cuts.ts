import json from './cuts.json'

/** A window onto one of the pictures of the site. Everything is in px of that picture. */
export type Cut = {
  routeId: string
  asset: string
  /** Of the whole picture. */
  size: number[]
  /** Left, top, right, bottom. */
  box: number[]
  clip?: number[][]
  outline: string
  /** The middle of somebody's head. */
  headX?: number
}
export type CutName = keyof typeof json
export const CUTS: Record<CutName, Cut> = json

/** From the top of a piece to the ground it stands on. Otherwise that is its lower edge. */
const FEET: Partial<Record<CutName, number>> = {
  waver: 249,
  drill: 541,
  truck_body: 831,
  barrier: 372,
  foreman: 530,
  placard: 291,
  pile: 378,
  back_hog: 247,
  ladder: 330,
}
export const footOf = (cut: CutName) => FEET[cut] ?? CUTS[cut].box[3]! - CUTS[cut].box[1]!

/** The scaffold in floors: its legs, any number of storeys, and what sticks out on top. */
export const TOWER = { scale: 1.25, legs: 127, storey: 84, width: 221 }
/** From the ground to the floor somebody stands on up there, in scene px. */
export const towerTop = (storeys: number) => (TOWER.legs + TOWER.storey * storeys) * TOWER.scale
