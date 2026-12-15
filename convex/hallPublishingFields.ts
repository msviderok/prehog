import { v, ConvexError, type Infer } from 'convex/values'
import { validMaterial } from '../engine-bridge/index'
import { isBundledFloor } from '../engine-bridge/bundled-floor'
import { completeReview, licenseLink, publishableLicense, sourceLink } from '../engine-bridge/publishing'
import { fitsCrop, tileId, validImageHash, validPackId } from '../engine-bridge/tiles'

export const settings = v.object({ tile: v.number(), opacity: v.number(), hue: v.number() })
const credit = v.object({
  packId: v.string(),
  pack: v.string(),
  image: v.string(),
  originalHash: v.string(),
  width: v.number(),
  height: v.number(),
  source: v.string(),
  creator: v.string(),
  license: v.string(),
  licenseLink: v.optional(v.string()),
  attribution: v.string(),
  evidence: v.string(),
  confirmed: v.literal(true),
  crop: v.optional(
    v.object({
      x: v.number(),
      y: v.number(),
      size: v.union(v.literal(16), v.literal(32), v.literal(64)),
    }),
  ),
})
export const draftInput = v.object({
  material: settings.extend({ name: v.string() }),
  credit: v.optional(credit),
})
export const floorView = v.object({
  settings,
  asset: v.union(
    v.object({ kind: v.literal('bundled'), name: v.string() }),
    v.object({ kind: v.literal('upload'), url: v.string() }),
  ),
})
export const floorSnapshot = draftInput.extend({
  floor: floorView,
  digest: v.optional(v.string()),
})

export function fail(message: string): never {
  throw new ConvexError(message)
}

export function validateDraft({ material, credit }: Infer<typeof draftInput>) {
  if (!validMaterial(material)) fail('Invalid floor settings.')
  if (isBundledFloor(material.name)) {
    if (credit) fail('Invalid bundled material.')
    return
  }
  if (!credit || !completeReview(credit) || !publishableLicense(credit.license)) {
    fail('Review credits before publishing.')
  }
  if (
    !validPackId(credit.packId) ||
    !validImageHash(credit.originalHash) ||
    !validImageHash(credit.evidence) ||
    credit.source.length > 512 ||
    !sourceLink(credit.source) ||
    credit.licenseLink !== licenseLink(credit.license) ||
    ![credit.width, credit.height].every((size) => Number.isInteger(size) && size >= 1 && size <= 8192) ||
    ![credit.pack, credit.image, credit.creator, credit.license].every((text) => text.trim() && text.length <= 512) ||
    credit.attribution.length > 8192 ||
    /[\u0000-\u001f\u007f]/.test(credit.image)
  ) {
    fail('Invalid material provenance.')
  }
  const { crop, packId, originalHash } = credit
  if (crop && !fitsCrop(crop, credit.width, credit.height)) fail('Invalid tile crop.')
  const name = crop ? 'tile:' + tileId(packId, originalHash, crop) : `local:${packId}:${originalHash}`
  if (material.name !== name) fail('Material and credit do not match.')
}

export function floorSettings({ tile, opacity, hue }: Infer<typeof settings>) {
  return { tile, opacity, hue }
}
