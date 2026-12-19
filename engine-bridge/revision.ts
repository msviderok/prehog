import type { Layout, Snapshot } from './layout-types.ts'

export function normalizeSnapshot(snapshot: Snapshot): Snapshot {
  if ('scene' in snapshot) return snapshot
  return { far: { scale: snapshot.far.scale }, near: { scale: snapshot.near.scale } }
}

function canonical(value: unknown): string {
  return JSON.stringify(value, (_, item: unknown) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b)))
      : item,
  )
}

export const equal = (a: unknown, b: unknown) => a === b || canonical(a) === canonical(b)

/** All changes point from the published state to the draft. */
export function sceneChanges(before: Layout, after: Layout) {
  const old = new Map(before.elements.map((item) => [item.id, item]))
  const current = new Map(after.elements.map((item) => [item.id, item]))
  const added = after.elements.filter((item) => !old.has(item.id))
  const removed = before.elements.filter((item) => !current.has(item.id))
  const changed = after.elements.flatMap((item) => {
    const previous = old.get(item.id)
    return previous && !equal(previous, item) ? [{ previous, item }] : []
  })
  const reordered = !equal(
    [...old.keys()].filter((id) => current.has(id)),
    [...current.keys()].filter((id) => old.has(id)),
  )
  return {
    added,
    removed,
    changed,
    reordered,
    floor: !equal(before.floor, after.floor),
    spawn: !equal(before.spawn, after.spawn),
  }
}

export function changeSummary(before: Snapshot | null, after: Snapshot) {
  if (!before) return 'scene' in after ? `${after.elements.length} added` : '2 anchors'
  if ('scene' in before && 'scene' in after) {
    const { added, removed, changed, reordered, floor, spawn } = sceneChanges(before, after)
    return (
      [
        added.length && `${added.length} added`,
        removed.length && `${removed.length} removed`,
        changed.length && `${changed.length} changed`,
        reordered && 'order',
        floor && 'floor edges',
        spawn && 'spawn',
      ]
        .filter(Boolean)
        .join(' · ') || 'No changes'
    )
  }
  if ('scene' in before || 'scene' in after) return 'Different scopes'
  const anchors = (['far', 'near'] as const).filter((key) => before[key].scale !== after[key].scale)
  return anchors.length
    ? `${anchors.length} anchor${anchors.length === 1 ? '' : 's'} changed · ${anchors.join(', ')}`
    : 'No changes'
}
