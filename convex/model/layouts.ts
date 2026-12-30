import type { CurrentScene, LayoutKey } from '../../engine-bridge/layout-types'
import type { Doc, Id } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { OLD_SCENE } from './scenes'

/** What is live right now. Falls back to the old name of a scene that has not been migrated, see `scenes.ts`. */
export async function liveFor(ctx: QueryCtx, key: LayoutKey) {
  const stored = (name: Doc<'layout_live'>['key']) =>
    ctx.db
      .query('layout_live')
      .withIndex('by_key', (q) => q.eq('key', name))
      .unique()
  return (await stored(key)) ?? (key === 'experience' ? stored(OLD_SCENE) : null)
}

export async function draftFor(ctx: QueryCtx, owner: Id<'users'>, key: LayoutKey) {
  const stored = (name: Doc<'layout_drafts'>['key']) =>
    ctx.db
      .query('layout_drafts')
      .withIndex('by_owner_key', (q) => q.eq('owner', owner).eq('key', name))
      .unique()
  return (await stored(key)) ?? (key === 'experience' ? stored(OLD_SCENE) : null)
}

export async function liveSpawn(ctx: QueryCtx, scene: CurrentScene) {
  const live = await liveFor(ctx, scene)
  if (!live || !('scene' in live.snapshot)) throw new Error(`Layout for ${scene} has not been published.`)
  return live.snapshot.spawn
}

export function uploadFor(ctx: QueryCtx, sha256: string) {
  return ctx.db
    .query('layout_uploads')
    .withIndex('by_sha256', (q) => q.eq('sha256', sha256))
    .unique()
}
