import { PLAYER_HITBOX_SIZE, SCENE } from '@/lib/constants'
import { sceneFootprint, type SceneFloorConfig } from './scene-floor'
import bounds from './footprints.gen.json'
import script from './script.json'
import type { ChipTarget, LegacyStopId, Line, SceneKind, Script, Segment, Step, Stop, StopId } from './types'

export const SCRIPT = script as Script
type Points = Record<StopId | 'door', { x: number; y: number }>
export const STOP_POS: Points = {
  door: { x: 10, y: 68 },
  values: { x: 22, y: 68 },
  role: { x: 34, y: 68 },
  requirements: { x: 58, y: 68 },
  nice: { x: 71, y: 82 },
}
const minX = (PLAYER_HITBOX_SIZE.width * 50) / SCENE.application.width
function collider(name: keyof typeof bounds, x: number, y: number, scale: number, id: string = name, skew = 0) {
  const { rect: pixels, height } = bounds[name]
  const rect = sceneFootprint(pixels, { x, y, scale, height, skew }, SCENE.application)
  if (name === 'hog_donotcross') rect.y1 = top
  return { id, rect }
}
const top = 58
export const FLOOR: SceneFloorConfig = {
  top,
  bottom: 92,
  minX,
  maxX: 100 - minX,
  playerFoot: { halfW: 2, halfH: 1.5 },
  depthScale: { top: 0.85, bottom: 1 },
  colliders: [
    collider('hog_donotcross', 0, 20, 0.5),
    collider('c_asset_normal', 30, 30, 0.9, 'c_asset_normal_left'),
    collider('c_asset_normal', 37.5, 30, 0.9, 'c_asset_normal_right'),
    collider('c_asset_ladder', 33, 32, 0.9, 'c_asset_ladder', -6),
    collider('hog_noting', 74, 25, 0.55),
  ],
}
export function normalizeVisited(ids: (StopId | LegacyStopId)[]): StopId[] {
  return [...new Set(ids.map((id) => (id === 'who' || id === 'do' ? 'role' : id)))]
}
export const DOCK_TOP: ReadonlySet<StopId> = new Set<StopId>(['role'])
export const TYPE_CPS = 90
const TODO = 'TODO(you)'

export function stepsFor(lines: Line[]): Step[] {
  const steps: Step[] = []
  let pair: Extract<Step, { pair: true }> | undefined
  for (const line of lines) {
    if (line.kind === 'quote' && line.speaker === 'hog') {
      pair = { pair: true, quote: line, answers: [] }
      steps.push(pair)
    } else if (pair && line.speaker === 'me' && (line.kind === 'answer' || line.kind === 'gap')) {
      pair.answers.push(line)
    } else {
      pair = undefined
      steps.push({ pair: false, line })
    }
  }
  return steps
}

export function splitTodo(text: string): Segment[] {
  const i = text.indexOf(TODO)
  if (i < 0) return text ? [{ text, todo: false }] : []
  const todo = { text: text.slice(i), todo: true }
  return i === 0 ? [todo] : [{ text: text.slice(0, i), todo: false }, todo]
}

export function isComplete(visited: ReadonlySet<StopId>, total: number): boolean {
  return visited.size === total
}

export function chipTargets(fromId: StopId | null, visited: ReadonlySet<StopId>, order: StopId[]): ChipTarget[] {
  const targets: ChipTarget[] = order.filter((id) => id !== fromId)
  if (isComplete(visited, order.length)) targets.unshift('wrap')
  return targets
}

export function chipsCopy(fromId: StopId | null, visitedCount: number, total: number): { title: string; sub: string } {
  return {
    title: fromId ? 'Where next?' : 'Where should we start?',
    sub:
      visitedCount === total
        ? 'Every hog visited. Wrap up for my scorecard, or revisit any stop.'
        : `${visitedCount} of ${total} sections visited. Pick any. There's no fixed order.`,
  }
}

export function dockFor(kind: SceneKind, stopId: StopId | null): 'top' | 'bottom' {
  return kind === 'stop' && stopId && DOCK_TOP.has(stopId) ? 'top' : 'bottom'
}

export function speakerName(line: Line, stop: Stop | null): string {
  return line.speaker === 'hog' && stop ? stop.hog : 'Me'
}

export function liveText(step: Step, stop: Stop | null): string {
  const lines = step.pair ? [step.quote, ...step.answers] : [step.line]
  return lines.map((line) => `${speakerName(line, stop)}: ${line.lead ? `${line.lead}. ` : ''}${line.text}`).join(' ')
}

export function scoreEvidenceSegments(evidence: string): Segment[] {
  return evidence
    .split(/(TODO\(you\))/)
    .filter(Boolean)
    .map((text) => ({ text, todo: text === TODO }))
}
