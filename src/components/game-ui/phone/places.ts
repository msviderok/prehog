import type { EncounterElement } from '@/routes/_authed/-components/scene-geometry'
import type { ExperienceStageId } from '@/routes/_authed/experience/-experienceStages'

/** What the map calls the scenes, and the places in them that are worth a name. */
export const SCENE_TITLES: Record<CurrentScene, string> = {
  main: 'The street',
  experience: 'Experience',
  application: 'The application',
  pet: 'Personal projects',
  personal: 'The café',
}

const STOPS: Record<CurrentScene, Record<string, string>> = {
  main: {
    intro: 'Hawg',
    experience: 'Experience',
    wardrobe: 'Wardrobe',
    pet: 'Personal projects',
    application: 'Application',
    wardrobe2: 'Second wardrobe',
    drawboard: 'Graffiti wall',
    personal: 'Café',
    temp1: '???',
    temp2: 'Dance party',
    'last-door': 'The end',
  },
  experience: {
    door: 'Door to the street',
    stage1: 'The Journey Begins',
    stage2: 'Embracing the Front End',
    stage3: 'OverlayAnalytics',
    stage4: 'Valora & Open Source',
    stage5: 'Imagining PostHog',
  },
  application: {
    door: 'Door to the street',
    values: 'Values',
    role: 'The role',
    requirements: 'Requirements',
    nice: 'Nice to have',
  },
  pet: { door: 'Door to the street' },
  personal: { door: 'Door to the street' },
}

export type Stop = { key: string; name: string; x: number }

/** The named places of a scene from left to right. What has no name yet is left out. */
export const stopsOf = (scene: CurrentScene, encounters: Pick<EncounterElement, 'encounter' | 'x'>[]): Stop[] =>
  encounters
    .flatMap(({ encounter, x }) => {
      const name = Object.hasOwn(STOPS[scene], encounter) ? STOPS[scene][encounter] : undefined
      return name ? [{ key: encounter, name, x }] : []
    })
    .sort((a, b) => a.x - b.x)

/** So close, in px of the scene, that you are "at" a place. */
const NEAR = 215

export const stopAt = (stops: Stop[], x: number, pxPerUnit: number) =>
  stops
    .map((stop) => ({ stop, distance: Math.abs(stop.x - x) * pxPerUnit }))
    .filter(({ distance }) => distance < NEAR)
    .sort((a, b) => a.distance - b.distance)[0]?.stop

export const isStageWithCode = (key: string): key is ExperienceStageId => /^stage[1-4]$/.test(key)
