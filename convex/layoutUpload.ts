'use node'

import { createHash, randomUUID } from 'node:crypto'
import { ConvexError, v } from 'convex/values'
import { action, env } from './_generated/server'
import { internal } from './_generated/api'
import { layoutCredit, rect } from './layoutPublishingFields'
import { secureImageUrl, validFootprint, validLayoutCredit, type UploadSource } from '../engine-bridge/layout-types'
import { imageInfo } from '../engine-bridge/image-info'
import { maxUploadBytes } from '../engine-bridge/publishing'

function fail(message: string): never {
  throw new ConvexError(message)
}

export const upload = action({
  args: { bytes: v.bytes(), credit: layoutCredit, footprint: rect },
  handler: async (ctx, { bytes, credit, footprint }): Promise<Omit<UploadSource, 'credit'>> => {
    await ctx.runQuery(internal.layoutUploads.authorize, {})
    if (!validLayoutCredit(credit, true)) fail('Invalid image credits or provenance.')
    if (!bytes.byteLength || bytes.byteLength > maxUploadBytes) fail('Select an image up to 3 MiB.')
    const image = new Uint8Array(bytes)
    const { width, height, type } = readImage(image)
    const { crop } = credit
    if (width !== (crop?.size ?? credit.width) || height !== (crop?.size ?? credit.height) || (crop && type !== 'png'))
      fail('Image does not match the selected original or crop.')
    const sha256 = createHash('sha256').update(image).digest('hex')
    if (!crop && sha256 !== credit.originalHash) fail('Image does not match the selected original.')
    if (!validFootprint(footprint, width, height)) fail('Invalid image footprint.')

    const token = env.UPLOADTHING_TOKEN
    if (!token) fail('UploadThing is not configured.')
    const lock = { sha256, lease: randomUUID() }
    const stored = await ctx.runMutation(internal.layoutUploads.reserve, lock)
    if (stored) return stored

    try {
      // Loaded only when an upload is really needed, so dedupe hits never touch UploadThing.
      const { UTApi, UTFile } = await import('uploadthing/server')
      const client = new UTApi({ token, logLevel: 'None' })
      const response = await client.uploadFiles(
        new UTFile([bytes], sha256 + '.' + type, { type: type === 'jpg' ? 'image/jpeg' : 'image/' + type }),
      )
      if (response.error) {
        console.error('UploadThing rejected image', response.error.code, response.error.message)
        fail('Upload failed. Try again.')
      }
      const { key, ufsUrl: url } = response.data
      if (!key || !secureImageUrl(url) || new URL(url).pathname !== '/f/' + key) fail('Upload failed. Try again.')
      const result = { sha256, key, url, width, height, footprint }
      await ctx.runMutation(internal.layoutUploads.finish, { ...lock, result })
      return result
    } catch (error) {
      console.error('UploadThing request failed', error instanceof Error ? error.message : 'Unknown error')
      await ctx.runMutation(internal.layoutUploads.finish, { ...lock, result: null }).catch(() => {})
      fail('Upload failed. Try again.')
    }
  },
})

function readImage(image: Uint8Array) {
  return imageInfo(image) ?? fail('Use a PNG, JPEG or WebP image.')
}
