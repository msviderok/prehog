import { v } from 'convex/values'
import { internal } from './_generated/api'
import { internalMutation, type MutationCtx } from './_generated/server'
import { currentKey, currentSnapshot, currentXPositions, isOldSnapshot, OLD_SCENE } from './model/scenes'

/**
 * Renames the scene `tour` to `experience` in everything that is stored. Safe to run again, and while people play:
 * until a row had its turn it is read under its new name, see `model/scenes.ts`.
 *
 *   1. Deploy the version that has this file. It accepts both names.
 *   2. pnpm exec convex run migrations:renameTourScene            the dev deployment
 *      pnpm exec convex run migrations:renameTourScene --prod     production
 *      It goes through the tables in small batches and schedules the next one itself.
 *   3. Run it once more when no tab with the old version is open. The logs say what was renamed (`convex logs`), so
 *      nothing in them means that nothing is left.
 *   4. In a later deploy drop `tour` from `fields.ts` and `schema.ts`, and remove this file and `model/scenes.ts`.
 */
const TABLES = [
  'layout_live',
  'layout_revisions',
  'layout_drafts',
  'game_user_state',
  'game_user_last_known_x',
] as const
type Table = (typeof TABLES)[number]

const table = v.union(
  v.literal('layout_live'),
  v.literal('layout_revisions'),
  v.literal('layout_drafts'),
  v.literal('game_user_state'),
  v.literal('game_user_last_known_x'),
)
/** A layout can be large, and a transaction only reads so much. */
const BATCH = 20

/** Renames one page of a table. */
async function renamePage(ctx: MutationCtx, name: Table, cursor: string | null) {
  const paginationOpts = { cursor, numItems: BATCH }
  let renamed = 0
  switch (name) {
    case 'layout_live':
    case 'layout_revisions':
    case 'layout_drafts': {
      const { page, isDone, continueCursor } = await ctx.db.query(name).paginate(paginationOpts)
      for (const row of page) {
        if (row.key !== OLD_SCENE && !isOldSnapshot(row.snapshot)) continue
        await ctx.db.patch(name, row._id, { key: currentKey(row.key), snapshot: currentSnapshot(row.snapshot) })
        renamed++
      }
      return { renamed, isDone, continueCursor }
    }
    case 'game_user_state': {
      const { page, isDone, continueCursor } = await ctx.db.query(name).paginate(paginationOpts)
      for (const row of page) {
        if (row.scene !== OLD_SCENE && row.lastKnownXPosition?.tour === undefined) continue
        await ctx.db.patch(name, row._id, {
          scene: currentKey(row.scene),
          lastKnownXPosition: currentXPositions(row.lastKnownXPosition),
        })
        renamed++
      }
      return { renamed, isDone, continueCursor }
    }
    case 'game_user_last_known_x': {
      const { page, isDone, continueCursor } = await ctx.db.query(name).paginate(paginationOpts)
      for (const row of page) {
        if (row.scene !== OLD_SCENE) continue
        const newer = await ctx.db
          .query(name)
          .withIndex('by_user_scene', (q) => q.eq('userId', row.userId).eq('scene', 'experience'))
          .first()
        // They have been back since the deploy, so this is where they stood before that.
        if (newer) await ctx.db.delete(name, row._id)
        else await ctx.db.patch(name, row._id, { scene: 'experience' })
        renamed++
      }
      return { renamed, isDone, continueCursor }
    }
  }
}

export const renameTourScene = internalMutation({
  args: { table: v.optional(table), cursor: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, args): Promise<null> => {
    const name = args.table ?? TABLES[0]
    const { renamed, isDone, continueCursor } = await renamePage(ctx, name, args.cursor ?? null)
    if (renamed) console.log(`${name}: renamed ${renamed}`)
    const next = isDone ? TABLES[TABLES.indexOf(name) + 1] : name
    if (!next) return null
    await ctx.scheduler.runAfter(0, internal.migrations.renameTourScene, {
      table: next,
      ...(!isDone && { cursor: continueCursor }),
    })
    return null
  },
})
