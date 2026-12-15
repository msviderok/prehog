'use node'

import { createHash, randomUUID } from 'node:crypto'
import { imageSize } from 'image-size'
import { UTApi, UTFile } from 'uploadthing/server'
import { v } from 'convex/values'
import { action, env } from './_generated/server'
import { internal } from './_generated/api'
import { draftInput, fail, validateDraft } from './hallPublishingFields'
import { maxFloorBytes, type Draft } from '../engine-bridge/publishing'

export const save = action({
  args: { input: draftInput, expectedDraft: v.number(), bytes: v.optional(v.bytes()) },
  handler: async (ctx, { input, expectedDraft, bytes }): Promise<Draft> => {
    await ctx.runQuery(internal.hallPublishing.authorizeSave, { expectedDraft })
    validateDraft(input)
    const { credit } = input
    if (!credit) {
      if (bytes !== undefined) fail('Bundled materials do not need an upload.')
      return ctx.runMutation(internal.hallPublishing.save, { input, expectedDraft })
    }

    if (!bytes || !bytes.byteLength || bytes.byteLength > maxFloorBytes) fail('Select an image up to 3 MiB.')
    const image = new Uint8Array(bytes)
    const dimensions = readImage(image)
    const { crop } = credit
    if (
      dimensions.width !== (crop?.size ?? credit.width) ||
      dimensions.height !== (crop?.size ?? credit.height) ||
      (crop && dimensions.type !== 'png')
    )
      fail('Image does not match the selected original or crop.')
    const digest = createHash('sha256').update(image).digest('hex')
    if (!crop && digest !== credit.originalHash) fail('Image does not match the selected original.')

    const lease = randomUUID()
    const upload = await ctx.runMutation(internal.hallPublishing.reserveUpload, { digest, lease, expectedDraft })
    if (upload) {
      const token = env.UPLOADTHING_TOKEN
      try {
        if (!token) fail('UploadThing is not configured.')
        const client = new UTApi({ token, logLevel: 'None' })
        const type = dimensions.type === 'jpg' ? 'jpeg' : dimensions.type
        const response = await client.uploadFiles(
          new UTFile([bytes], digest + '.' + dimensions.type, { type: 'image/' + type }),
        )
        if (response.error) fail('Upload failed. Try saving again.')
        await ctx.runMutation(internal.hallPublishing.finishUpload, {
          digest,
          lease,
          result: { key: response.data.key, url: response.data.ufsUrl },
        })
      } catch {
        await ctx.runMutation(internal.hallPublishing.finishUpload, { digest, lease, result: null }).catch(() => {})
        fail(token ? 'Upload failed. Try saving again.' : 'UploadThing is not configured.')
      }
    }
    return ctx.runMutation(internal.hallPublishing.save, { input, expectedDraft, digest })
  },
})

function readImage(image: Uint8Array) {
  try {
    const result = imageSize(image)
    if (result.type === 'png' && completePng(image)) return result
    if (result.type === 'jpg' && image[image.length - 2] === 0xff && image[image.length - 1] === 0xd9) return result
    if (
      result.type === 'webp' &&
      new DataView(image.buffer, image.byteOffset, image.byteLength).getUint32(4, true) === image.length - 8
    )
      return result
  } catch {
    /* Report a safe validation error below. */
  }
  return fail('Use a PNG, JPEG or WebP image.')
}

function completePng(image: Uint8Array) {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength)
  let hasPixels = false
  for (let offset = 8; offset + 12 <= image.length;) {
    const length = view.getUint32(offset)
    const type = view.getUint32(offset + 4)
    const end = offset + 12 + length
    if (end > image.length) return false
    if (type === 0x49444154 && length > 0) hasPixels = true // IDAT
    if (type === 0x49454e44) return hasPixels && length === 0 && end === image.length // IEND
    offset = end
  }
  return false
}
