import type { CurrentScene } from '../../engine-bridge/layout-types'
import type { QueryCtx } from '../_generated/server'

export async function liveSpawn(ctx: QueryCtx, scene: CurrentScene) {
  const live = await ctx.db.query('layout_live').withIndex('by_key', (q) => q.eq('key', scene)).unique()
  if (!live || !('scene' in live.snapshot)) throw new Error(`Layout for ${scene} has not been published.`)
  return live.snapshot.spawn
}

export function uploadFor(ctx: QueryCtx, sha256: string) {
  return ctx.db.query('layout_uploads').withIndex('by_sha256', (q) => q.eq('sha256', sha256)).unique()
}
