/// <reference types="vite/client" />

import { createHash } from 'node:crypto'
import { convexTest } from 'convex-test'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { original } from '../engine-bridge/index'
import { historyPageSize, maxFloorBytes, type DraftInput } from '../engine-bridge/publishing'
import { api } from './_generated/api'
import { ensureUserExists } from './model/users'
import schema from './schema'

const uploadFiles = vi.hoisted(() => vi.fn())
vi.mock('uploadthing/server', () => ({
  UTApi: class {
    uploadFiles = uploadFiles
  },
  UTFile: class {
    constructor(
      readonly bytes: ArrayBuffer[],
      readonly name: string,
      readonly options: { type: string },
    ) {}
  },
}))

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])
const floor = api.hallPublishing
const save = api.hallUpload.save
const bundled = { material: original }
const uploadedUrl = 'https://fixture.ufs.sh/f/fixture-key'
const png = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg=='),
  (character) => character.charCodeAt(0),
).buffer
const originalHash = createHash('sha256').update(new Uint8Array(png)).digest('hex')
const imageCredit = {
  packId: '123-456',
  pack: 'Fixture textures',
  image: 'floor.png',
  originalHash,
  width: 1,
  height: 1,
  source: 'https://fixture.itch.io/tiles',
  creator: 'Fixture maker',
  license: 'CC0',
  licenseLink: 'https://creativecommons.org/publicdomain/zero/1.0/',
  attribution: 'Fixture textures by Fixture maker',
  evidence: 'e'.repeat(64),
  confirmed: true as const,
}
const external = { material: { ...original, name: 'local:123-456:' + originalHash }, credit: imageCredit }
const fakeUpload = { data: { key: 'fixture-key', ufsUrl: uploadedUrl }, error: null }

async function fixture() {
  const t = convexTest(schema, modules)
  const adminId = await t.run(async (ctx) => {
    await ensureUserExists(ctx, { clerkUserId: 'admin' })
    await ensureUserExists(ctx, { clerkUserId: 'player' })
    return (await ctx.db
      .query('users')
      .withIndex('by_clerkId', (q) => q.eq('externalId', 'admin'))
      .unique())!._id
  })
  vi.stubEnv('ADMIN_ID', adminId)
  vi.stubEnv('UPLOADTHING_TOKEN', 'fixture-only')
  uploadFiles.mockResolvedValue(fakeUpload)
  return { t, admin: t.withIdentity({ subject: 'admin' }), player: t.withIdentity({ subject: 'player' }) }
}

afterEach(() => {
  vi.unstubAllEnvs()
  uploadFiles.mockReset()
})

describe('personal hall publishing', () => {
  it('authorizes every editor operation, including upload', async () => {
    const { t, player } = await fixture()
    for (const client of [t, player]) {
      await expect(client.query(floor.state, {})).rejects.toThrow('Admin access required')
      await expect(client.query(floor.load, { version: 1 })).rejects.toThrow('Admin access required')
      await expect(client.query(floor.history, {})).rejects.toThrow('Admin access required')
      await expect(client.action(save, { input: external, bytes: png, expectedDraft: 0 })).rejects.toThrow(
        'Admin access required',
      )
      await expect(
        client.mutation(floor.publish, {
          input: bundled,
          expectedDraft: 0,
          expectedHead: 0,
          confirmed: true,
        }),
      ).rejects.toThrow('Admin access required')
      await expect(
        client.mutation(floor.rollback, {
          revision: 1,
          expectedHead: 2,
          confirmed: true,
        }),
      ).rejects.toThrow('Admin access required')
      await expect(client.query(floor.live, {})).resolves.toBeNull()
    }
    expect(uploadFiles).not.toHaveBeenCalled()
  })

  it('rejects invalid settings, provenance, image bytes and unconfirmed credits before upload', async () => {
    const { admin } = await fixture()
    for (const input of [
      { material: { ...original, tile: 900 } },
      { material: { ...original, opacity: 90.5 } },
      { material: { ...original, name: 'Wood_99-256x256.png' } },
      { ...external, credit: { ...imageCredit, license: 'Unknown' } },
      { ...external, credit: { ...imageCredit, confirmed: false } },
      { ...external, credit: { ...imageCredit, license: 'CC BY-NC 4.0' } },
      { ...external, credit: { ...imageCredit, source: 'https://example.com/floor.png' } },
      { ...external, credit: { ...imageCredit, crop: { x: 0, y: 0, size: 16 } } },
      { ...external, credit: { ...imageCredit, evidence: 'stale' } },
      { ...external, credit: { ...imageCredit, licenseLink: 'https://example.com' } },
    ]) {
      await expect(admin.action(save, { input: input as DraftInput, expectedDraft: 0, bytes: png })).rejects.toThrow()
    }
    await expect(
      admin.action(save, { input: external, expectedDraft: 0, bytes: new ArrayBuffer(maxFloorBytes + 1) }),
    ).rejects.toThrow('3 MiB')
    await expect(admin.action(save, { input: external, expectedDraft: 0, bytes: png.slice(0, 24) })).rejects.toThrow(
      'PNG, JPEG or WebP',
    )
    await expect(
      admin.action(save, { input: external, expectedDraft: 0, bytes: new Uint8Array([1, 2]).buffer }),
    ).rejects.toThrow('PNG, JPEG or WebP')
    await expect(admin.action(save, { input: bundled, expectedDraft: 0, bytes: png })).rejects.toThrow(
      'Bundled materials',
    )
    vi.stubEnv('UPLOADTHING_TOKEN', '')
    await expect(admin.action(save, { input: external, expectedDraft: 0, bytes: png })).rejects.toThrow(
      'UploadThing is not configured',
    )
    expect(uploadFiles).not.toHaveBeenCalled()
  })

  it('keeps drafts private, deduplicates bytes, and rejects stale draft or live versions', async () => {
    const { t, admin, player } = await fixture()
    const first = await admin.action(save, { input: external, bytes: png, expectedDraft: 0 })
    expect(first.version).toBe(1)
    expect((await admin.query(floor.load, { version: 1 })).draft).toEqual(first)
    expect(await player.query(floor.live, {})).toBeNull()
    expect(await admin.action(save, { input: external, bytes: png, expectedDraft: 1 })).toEqual(first)
    const edited = { ...external, material: { ...external.material, hue: 0 } }
    expect((await admin.action(save, { input: edited, bytes: png, expectedDraft: 1 })).version).toBe(2)
    expect(uploadFiles).toHaveBeenCalledTimes(1)
    expect(uploadFiles.mock.calls[0]?.[0].options.type).toBe('image/png')
    await expect(admin.action(save, { input: bundled, expectedDraft: 1 })).rejects.toThrow('Draft changed')
    await expect(admin.query(floor.load, { version: 1 })).rejects.toThrow('Draft changed')
    const confirmed = { confirmed: true as const, expectedHead: 0 }
    await expect(admin.mutation(floor.publish, { ...confirmed, input: edited, expectedDraft: 1 })).rejects.toThrow(
      'Draft changed',
    )
    await expect(
      admin.mutation(floor.publish, {
        ...confirmed,
        input: { ...edited, credit: { ...imageCredit, evidence: 'a'.repeat(64) } },
        expectedDraft: 2,
      }),
    ).rejects.toThrow('Save the current material and credits')
    expect(await admin.mutation(floor.publish, { ...confirmed, input: edited, expectedDraft: 2 })).toBe(1)
    expect(await t.query(floor.live, {})).toEqual({
      settings: { tile: 256, opacity: 100, hue: 0 },
      asset: { kind: 'upload', url: uploadedUrl },
    })
    await expect(admin.mutation(floor.publish, { ...confirmed, input: edited, expectedDraft: 2 })).rejects.toThrow(
      'Live revision changed',
    )
    expect(await t.run((ctx) => ctx.db.query('hall_revisions').unique())).toMatchObject({
      revision: 1,
      snapshot: { credit: imageCredit, digest: originalHash },
    })
    // Simulate a change in admin configuration. Each admin sees their own saved draft.
    const playerId = await t.run((ctx) =>
      ctx.db
        .query('users')
        .withIndex('by_clerkId', (q) => q.eq('externalId', 'player'))
        .unique(),
    )
    vi.stubEnv('ADMIN_ID', playerId!._id)
    expect((await player.query(floor.state, {})).draft).toBeNull()
  })

  it('atomically rolls the live pointer and credits forward while retaining indexed history', async () => {
    const { t, admin } = await fixture()
    await admin.action(save, { input: external, bytes: png, expectedDraft: 0 })
    await admin.mutation(floor.publish, { input: external, expectedDraft: 1, expectedHead: 0, confirmed: true })
    await admin.action(save, { input: bundled, expectedDraft: 1 })
    for (let expectedHead = 1; expectedHead <= historyPageSize; expectedHead++) {
      await admin.mutation(floor.publish, { input: bundled, expectedDraft: 2, expectedHead, confirmed: true })
    }
    await expect(
      admin.mutation(floor.rollback, { revision: 1, expectedHead: historyPageSize, confirmed: true }),
    ).rejects.toThrow('Live revision changed')
    expect(
      await admin.mutation(floor.rollback, { revision: 1, expectedHead: historyPageSize + 1, confirmed: true }),
    ).toBe(historyPageSize + 2)
    const [head, restored, first] = await t.run(async (ctx) =>
      Promise.all([
        ctx.db.query('hall_live').unique(),
        ctx.db.query('hall_revisions').order('desc').first(),
        ctx.db.query('hall_revisions').first(),
      ]),
    )
    expect(head?.revision).toBe(restored?.revision)
    expect(head?.floor).toEqual(restored?.snapshot.floor)
    expect(restored?.snapshot).toEqual(first?.snapshot)
    expect(restored?.snapshot.credit).toEqual(imageCredit)
    const history = await admin.query(floor.history, {})
    expect(history).toHaveLength(historyPageSize)
    expect(history[0]).toMatchObject({ revision: historyPageSize + 2, restoredFrom: 1 })
    expect(
      (await admin.query(floor.history, { before: history[history.length - 1]!.revision })).map((row) => row.revision),
    ).toEqual([2, 1])
  })

  it('uploads only the selected crop and keeps the original provenance', async () => {
    const { admin } = await fixture()
    const image = (encoded: string) => Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))
    const parent = image(
      'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAK0lEQVR4nO3OIQEAAAwEoetfeovxBoGn6sYEBAQEBAQEBAQEBAQEBAS2gQe3tfwuZanJ7gAAAABJRU5ErkJggg==',
    )
    const tile = image(
      'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAGElEQVR4nGNgYGD4TyEeNWDUgFEDhocBAJvM/wGi6G+mAAAAAElFTkSuQmCC',
    )
    const originalHash = createHash('sha256').update(parent).digest('hex')
    const credit = { ...imageCredit, originalHash, width: 32, height: 32, crop: { x: 16, y: 0, size: 16 as const } }
    const material = { ...original, name: `tile:123-456:${originalHash}:16:0:16` }
    await expect(
      admin.action(save, { input: { material, credit }, bytes: parent.buffer, expectedDraft: 0 }),
    ).rejects.toThrow('original or crop')
    const draft = await admin.action(save, { input: { material, credit }, bytes: tile.buffer, expectedDraft: 0 })
    expect(draft.credit).toEqual(credit)
    expect(uploadFiles).toHaveBeenCalledTimes(1)
    expect(new Uint8Array(uploadFiles.mock.calls[0]?.[0].bytes[0])).toEqual(tile)
  })

  it('serializes duplicate uploads and releases a failed reservation for retry', async () => {
    const { t, admin } = await fixture()
    let finish!: (result: typeof fakeUpload | { error: string }) => void
    let started!: () => void
    const start = new Promise<void>((resolve) => {
      started = resolve
    })
    uploadFiles.mockImplementationOnce(() => {
      started()
      return new Promise((resolve) => {
        finish = resolve
      })
    })
    const request = { input: external, bytes: png, expectedDraft: 0 }
    const first = expect(admin.action(save, request)).rejects.toThrow('Upload failed')
    await start
    await expect(admin.action(save, request)).rejects.toThrow('already uploading')
    finish({ error: 'Fixture network error' })
    await first
    expect((await admin.query(floor.state, {})).draft).toBeNull()
    expect(await t.query(floor.live, {})).toBeNull()
    await expect(admin.action(save, request)).resolves.toMatchObject({ version: 1 })
    expect(uploadFiles).toHaveBeenCalledTimes(2)
  })
})
