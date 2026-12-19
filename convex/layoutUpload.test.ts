/// <reference types="vite/client" />

import { createHash } from 'node:crypto'
import { crc32, deflateSync } from 'node:zlib'
import { convexTest } from 'convex-test'
import { afterEach, expect, it, vi } from 'vite-plus/test'
import type { Layout, LayoutCredit } from '../engine-bridge/layout-types'
import { imageInfo } from '../engine-bridge/image-info'
import { api } from './_generated/api'
import { ensureUserExists } from './model/users'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])

// A complete 2×2 RGBA PNG; the bottom row is opaque.
function png() {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, crc])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(2, 0)
  header.writeUInt32BE(2, 4)
  header.set([8, 6, 0, 0, 0], 8)
  const rows = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 255, 1, 2, 3, 255])
  const bytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

const bytes = png()
const sha256 = createHash('sha256').update(new Uint8Array(bytes)).digest('hex')
const credit: LayoutCredit = {
  packId: 'pack',
  pack: 'Pack',
  image: 'tree.png',
  originalHash: sha256,
  width: 2,
  height: 2,
  source: 'https://creator.itch.io/pack',
  creator: 'Creator',
  license: 'CC0',
  licenseLink: 'https://creativecommons.org/publicdomain/zero/1.0/',
  attribution: 'None',
  evidence: 'a'.repeat(64),
  confirmed: true,
}
const footprint = { x1: 0, y1: 1, x2: 2, y2: 2 }
const main = { scene: 'main', floor: { left: 5, right: 95, top: 60, bottom: 90 }, spawn: { x: 10, y: 80 } } as const
const args = { bytes, credit, footprint }

async function setup() {
  const t = convexTest(schema, modules)
  const adminId = await t.run(async (ctx) => {
    // New users spawn from the live main Layout.
    const live = await ctx.db.insert('layout_live', { key: 'main', revision: 1, snapshot: { ...main, elements: [] } })
    await ensureUserExists(ctx, { clerkUserId: 'admin' })
    await ensureUserExists(ctx, { clerkUserId: 'visitor' })
    await ctx.db.delete('layout_live', live)
    const user = await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q) => q.eq('externalId', 'admin'))
      .unique()
    return user!._id
  })
  vi.stubEnv('ADMIN_ID', adminId)
  vi.stubEnv('UPLOADTHING_TOKEN', 'token')
  return { t, admin: t.withIdentity({ subject: 'admin' }), visitor: t.withIdentity({ subject: 'visitor' }) }
}

afterEach(() => vi.unstubAllEnvs())

it('rejects a non-admin upload', async () => {
  const { t, visitor } = await setup()
  for (const caller of [t, visitor]) {
    await expect(caller.action(api.layoutUpload.upload, args)).rejects.toThrow('Admin access required.')
  }
})

// A stored row short-circuits the action before UploadThing is loaded, so these tests never call it.
const stored = { sha256, key: 'key1', url: 'https://app.ufs.sh/f/key1', width: 2, height: 2, footprint }
const store = (t: Awaited<ReturnType<typeof setup>>['t']) =>
  t.run((ctx) => ctx.db.insert('layout_uploads', { ...stored, uploadedAt: 1 }))

it('returns the stored row for a sha256 that was already uploaded', async () => {
  const { t, admin } = await setup()
  await store(t)
  expect(await admin.action(api.layoutUpload.upload, args)).toEqual(stored)
  expect(await admin.action(api.layoutUpload.upload, args)).toEqual(stored)
  expect(await t.run((ctx) => ctx.db.query('layout_uploads').collect())).toHaveLength(1)
})

it('requires uncropped bytes to match credit.originalHash', async () => {
  const { admin } = await setup()
  await expect(
    admin.action(api.layoutUpload.upload, { ...args, credit: { ...credit, originalHash: 'b'.repeat(64) } }),
  ).rejects.toThrow('Image does not match the selected original.')
})

it('reports a missing UploadThing token', async () => {
  const { admin } = await setup()
  vi.stubEnv('UPLOADTHING_TOKEN', '')
  await expect(admin.action(api.layoutUpload.upload, args)).rejects.toThrow('UploadThing is not configured.')
})

it('rejects a draft upload element that has no layout_uploads row', async () => {
  const { t, admin } = await setup()
  const layout: Layout = {
    ...main,
    elements: [
      {
        kind: 'asset',
        id: 'itch-' + sha256.slice(0, 8),
        routeId: 'upload',
        asset: sha256 + '.png',
        x: 45,
        y: 40,
        scale: 1,
        plane: 'floor',
        upload: { sha256, key: 'key1', url: 'https://app.ufs.sh/f/key1', width: 2, height: 2, footprint, credit },
      },
    ],
  }
  const save = { key: 'main', snapshot: layout, expectedDraft: 0 } as const
  await expect(admin.mutation(api.layoutPublishing.saveDraft, save)).rejects.toThrow('Upload the image again.')
  await store(t)
  await expect(admin.mutation(api.layoutPublishing.saveDraft, save)).resolves.toMatchObject({ version: 1 })
})

it('reads the size of a complete PNG and rejects a truncated one', () => {
  const image = new Uint8Array(bytes)
  expect(imageInfo(image)).toEqual({ type: 'png', width: 2, height: 2 })
  expect(imageInfo(image.slice(0, image.length - 4))).toBeNull()
  expect(imageInfo(new Uint8Array([1, 2, 3]))).toBeNull()
})

it('keeps pending provenance on upload and draft reload, but never advances live', async () => {
  const { t, admin } = await setup()
  await store(t)
  const pending = { ...credit, confirmed: false, license: '', creator: '', attribution: '', source: '' }
  delete pending.licenseLink
  const upload = await admin.action(api.layoutUpload.upload, { ...args, credit: pending })
  const snapshot: Layout = {
    ...main,
    elements: [
      {
        kind: 'asset',
        id: 'tree',
        routeId: 'upload',
        asset: sha256 + '.png',
        plane: 'floor',
        scale: 1,
        x: 20,
        y: 40,
        upload: { ...upload, credit: pending },
      },
    ],
  }
  await admin.mutation(api.layoutPublishing.saveDraft, { key: 'main', snapshot, expectedDraft: 0 })
  expect(await admin.query(api.layoutPublishing.state, { key: 'main' })).toMatchObject({
    draft: { version: 1, snapshot },
  })
  await expect(
    admin.mutation(api.layoutPublishing.publish, { key: 'main', expectedDraft: 1, expectedHead: 0, confirmed: true }),
  ).rejects.toThrow('pending asset credits')
  expect(await t.query(api.layoutPublishing.live, { key: 'main' })).toBeNull()
  await expect(
    admin.action(api.layoutUpload.upload, { ...args, credit: { ...pending, confirmed: true } }),
  ).rejects.toThrow('Invalid image credits')
})
