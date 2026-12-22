import { starterGraffiti } from './-starterGraffiti'

const STORAGE_KEY = 'prehog:drawboard:v2'
export const VIEWBOX_WIDTH = 1094
export const VIEWBOX_HEIGHT = 516

export interface Point {
  x: number
  y: number
}

export interface Stroke {
  id: string
  color: string
  size: number
  points: Point[]
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function loadSavedStrokes(): Stroke[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    // Nobody has touched the wall yet. Once they do, even an empty wall is saved and stays empty.
    if (raw === null) return starterGraffiti()
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const valid: Stroke[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const candidate = item as Record<string, unknown>
      if (
        typeof candidate.id !== 'string' ||
        typeof candidate.color !== 'string' ||
        typeof candidate.size !== 'number' ||
        !Number.isFinite(candidate.size) ||
        candidate.size <= 0 ||
        !Array.isArray(candidate.points)
      ) {
        continue
      }
      const points: Point[] = []
      for (const pt of candidate.points) {
        if (
          pt &&
          typeof pt === 'object' &&
          typeof (pt as Point).x === 'number' &&
          typeof (pt as Point).y === 'number' &&
          Number.isFinite((pt as Point).x) &&
          Number.isFinite((pt as Point).y)
        ) {
          points.push({
            x: clamp((pt as Point).x, 0, VIEWBOX_WIDTH),
            y: clamp((pt as Point).y, 0, VIEWBOX_HEIGHT),
          })
        }
      }
      if (points.length > 0) {
        valid.push({
          id: candidate.id,
          color: candidate.color,
          size: candidate.size,
          points,
        })
      }
    }
    return valid
  } catch {
    return []
  }
}

export function saveStrokes(strokes: Stroke[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(strokes))
  } catch {
    // Ignore quota or private-browsing storage errors
  }
}
