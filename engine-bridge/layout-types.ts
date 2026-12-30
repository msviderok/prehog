import { completeReview, licenseLink, publishableLicense, sourceLink } from './publishing.ts'

export type LayoutCredit = {
  packId: string
  pack: string
  image: string
  originalHash: string
  width: number
  height: number
  source: string
  creator: string
  license: string
  licenseLink?: string
  attribution: string
  evidence: string
  confirmed: boolean
  crop?: { x: number; y: number; size: 16 | 32 | 64 }
}
export type UploadSource = {
  url: string
  key: string
  sha256: string
  width: number
  height: number
  footprint: Rect
  credit: LayoutCredit
}

export const scenes = ['main', 'experience', 'application', 'pet', 'personal'] as const
export type CurrentScene = (typeof scenes)[number]
export type LayoutKey = CurrentScene | 'perspective'
export type Point = { x: number; y: number }
export type Rect = { x1: number; y1: number; x2: number; y2: number }
export type Perspective = { far: { scale: number }; near: { scale: number } }
export type FloorEdges = { left: number; right: number; top: number; bottom: number }

export type AssetElement = {
  kind: 'asset'
  name?: string
  behaviour?: string
  disabled?: boolean
  depthY?: number
  id: string
  routeId: string
  asset: string
  x: number
  y: number
  scale: number
  skew?: number
  rotate?: number
  sizing?: 'scale' | 'stretch'
  repeat?: 'none' | 'x' | 'y' | 'both'
  tile?: number
  flipX?: boolean
  brightness?: number
  width?: number
  height?: number
  stretchY?: number
  opacity?: number
  blur?: number
  hue?: number
  sepia?: number
  shadow?: { enabled: boolean; radius?: number }
  float?: boolean
  upload?: UploadSource
  plane: 'backdrop' | 'floor'
  obstacle?: { box: 'sprite' } | { box: 'drawn'; rect: Rect; detached?: boolean }
}

export type EncounterElement = {
  kind: 'encounter'
  name?: string
  id: string
  encounter: string
  x: number
  y: number
  trigger: Rect
}

/** A collision box of its own, with no picture. `x` and `y` are its top left corner. */
export type ObstacleElement = {
  kind: 'obstacle'
  name?: string
  id: string
  x: number
  y: number
  width: number
  height: number
}
export const obstacleRect = ({ x, y, width, height }: ObstacleElement): Rect => ({
  x1: x,
  y1: y,
  x2: x + width,
  y2: y + height,
})

export type Layout = {
  scene: CurrentScene
  floor: FloorEdges
  spawn: Point
  elements: (AssetElement | EncounterElement | ObstacleElement)[]
}
export type Snapshot = Layout | Perspective

const finite = Number.isFinite
const unit = (n: number) => finite(n) && n >= 0 && n <= 100
const positive = (n: number) => finite(n) && n > 0
const fraction = (n: number) => finite(n) && n >= 0 && n <= 1
const validRect = ({ x1, y1, x2, y2 }: Rect) => [x1, y1, x2, y2].every(finite) && x1 < x2 && y1 < y2

export const imageHash = (value: string) => /^[0-9a-f]{64}$/.test(value)
export const imageSizeValid = (n: number) => Number.isSafeInteger(n) && n > 0

export function validFootprint(rect: Rect, width: number, height: number) {
  return (
    validRect(rect) &&
    [rect.x1, rect.x2, rect.y1, rect.y2].every(Number.isInteger) &&
    rect.x1 >= 0 &&
    rect.y1 >= 0 &&
    rect.x2 <= width &&
    rect.y2 <= height
  )
}

export function validLayoutCredit(credit: LayoutCredit, allowPending = false) {
  const { crop, width, height } = credit
  return (
    (credit.confirmed === true
      ? completeReview(credit) && publishableLicense(credit.license) && !!sourceLink(credit.source)
      : allowPending && credit.confirmed === false && (!credit.source || !!sourceLink(credit.source))) &&
    credit.licenseLink === licenseLink(credit.license) &&
    !!credit.packId.trim() &&
    !!credit.pack.trim() &&
    !!credit.image.trim() &&
    imageHash(credit.originalHash) &&
    imageHash(credit.evidence) &&
    imageSizeValid(width) &&
    imageSizeValid(height) &&
    (!crop ||
      ([16, 32, 64].includes(crop.size) &&
        [crop.x, crop.y].every((n) => Number.isInteger(n) && n >= 0 && n % crop.size === 0) &&
        crop.x + crop.size <= width &&
        crop.y + crop.size <= height))
  )
}

export function secureImageUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch {
    return false
  }
}

function validUpload(asset: AssetElement, allowPending: boolean) {
  const upload = asset.upload
  if (!upload) return asset.routeId !== 'upload'
  return (
    asset.routeId === 'upload' &&
    imageHash(upload.sha256) &&
    /\.(png|jpg|webp)$/.test(asset.asset) &&
    asset.asset.slice(0, asset.asset.lastIndexOf('.')) === upload.sha256 &&
    secureImageUrl(upload.url) &&
    !!upload.key.trim() &&
    imageSizeValid(upload.width) &&
    imageSizeValid(upload.height) &&
    validFootprint(upload.footprint, upload.width, upload.height) &&
    validLayoutCredit(upload.credit, allowPending)
  )
}

export function validateSnapshot(key: LayoutKey, snapshot: Snapshot, allowPending = false): string | undefined {
  if (key === 'perspective') {
    if ('scene' in snapshot) return 'Expected a Perspective snapshot.'
    const { far, near } = snapshot
    if (![far.scale, near.scale].every((scale) => scale >= 0.5 && scale <= 1.5)) {
      return 'Invalid Perspective anchors.'
    }
    return
  }

  if (!('scene' in snapshot) || snapshot.scene !== key) return 'Layout scene must match its key.'
  const {
    floor: { left, right, top, bottom },
    spawn,
    elements,
  } = snapshot
  if (![left, right, top, bottom].every(unit) || left >= right || top > bottom) return 'Invalid Floor edges.'
  if (!unit(spawn.x) || !unit(spawn.y) || spawn.x < left || spawn.x > right || spawn.y < top || spawn.y > bottom) {
    return 'Spawn must be inside the Floor edges.'
  }

  const ids = new Set<string>()
  for (const element of elements) {
    if (!element.id.trim() || ids.has(element.id) || !finite(element.x) || !finite(element.y)) {
      return 'Invalid or duplicate element.'
    }
    if (element.name !== undefined && (!element.name.trim() || element.name.length > 100)) return 'Invalid layer name.'
    ids.add(element.id)
    switch (element.kind) {
      case 'encounter':
        if (!element.encounter.trim() || !validRect(element.trigger)) return 'Invalid Encounter.'
        break
      case 'obstacle':
        if (!positive(element.width) || !positive(element.height)) return 'Invalid collision box.'
        break
      case 'asset': {
        const {
          routeId,
          asset,
          scale,
          width = 1,
          tile = 1,
          brightness = 1,
          height = 1,
          stretchY = 1,
          skew = 0,
          rotate = 0,
          hue = 0,
          blur = 0,
          opacity = 1,
          sepia = 0,
          repeat = 'none',
          plane,
          obstacle,
        } = element
        if (
          (element.behaviour !== undefined && (!element.behaviour.trim() || element.behaviour.length > 100)) ||
          (element.depthY !== undefined && !unit(element.depthY)) ||
          (element.disabled !== undefined && typeof element.disabled !== 'boolean') ||
          !validUpload(element, allowPending) ||
          !routeId.trim() ||
          !asset.trim() ||
          ![scale, width, height, stretchY, tile].every(positive) ||
          ![skew, rotate, hue, blur].every(finite) ||
          blur < 0 ||
          !fraction(opacity) ||
          !fraction(sepia) ||
          !fraction(brightness / 2) ||
          (element.flipX !== undefined && typeof element.flipX !== 'boolean') ||
          (element.shadow !== undefined &&
            (typeof element.shadow.enabled !== 'boolean' ||
              (element.shadow.radius !== undefined && !positive(element.shadow.radius)))) ||
          (element.float !== undefined && typeof element.float !== 'boolean') ||
          (element.sizing !== undefined && !['scale', 'stretch'].includes(element.sizing)) ||
          (obstacle?.box === 'drawn' && obstacle.detached !== undefined && typeof obstacle.detached !== 'boolean') ||
          !['none', 'x', 'y', 'both'].includes(repeat) ||
          !['backdrop', 'floor'].includes(plane) ||
          (obstacle && obstacle.box !== 'sprite' && (obstacle.box !== 'drawn' || !validRect(obstacle.rect)))
        )
          return 'Invalid asset.'
        break
      }
      default:
        return 'Unknown element kind.'
    }
  }
}
