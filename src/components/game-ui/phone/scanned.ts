import type { ExperienceStageId } from '@/routes/_authed/experience/-experienceStages'
import { createSignal } from 'solid-js'
import { isStageWithCode } from './places'

const KEY = 'prehog:scanned-stages'

function saved(): ExperienceStageId[] {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(stored) ? stored.filter((id): id is ExperienceStageId => isStageWithCode(String(id))) : []
  } catch {
    return []
  }
}

const [stages, setStages] = createSignal<readonly ExperienceStageId[]>(typeof window === 'undefined' ? [] : saved())

/** The stages whose code this browser has read. Their sites stay on the phone. */
export const scanned = {
  has: (key: string) => (stages() as readonly string[]).includes(key),
  add(stage: ExperienceStageId) {
    if (scanned.has(stage)) return
    setStages((all) => [...all, stage].sort())
    try {
      window.localStorage.setItem(KEY, JSON.stringify(stages()))
    } catch {
      // Then they are there for this visit.
    }
  },
  all: stages,
}
