import type { TourStop, TourTrack } from '../../-components/introGuide'

type Shop = {
  /** Where Hawg stands to introduce it, from its marker, in scene px. Never in front of the door or the shopkeeper. */
  hawg: number
  /** What lights up: the middle, from the marker, and how wide. */
  light: { x: number; width: number }
  /** What he says. He knows everybody. */
  line: string
  /** They walked past the door. */
  bye?: string
}

export const SHOPS: Record<TourStop, Shop> = {
  experience: {
    hawg: -316,
    light: { x: 9, width: 1500 },
    line: 'All the past jobs live here, each on its own little stage. Step into the light. I’ll hold your spot.',
    bye: 'Not now? It’ll still be here. It’s a building.',
  },
  wardrobe: {
    hawg: 473,
    light: { x: 13, width: 1080 },
    line: 'Free outfits! I’ve worn this shirt since the opening.',
  },
  pet: {
    hawg: -280,
    light: { x: 220, width: 1160 },
    line: 'He keeps one project in that bag. Ask him about it, nobody does.',
  },
  application: {
    hawg: -272,
    light: { x: 18, width: 1450 },
    line: 'The job application. It’s a whole building site, and they’ll let you ride the forklift.',
    bye: 'You’re walking past a forklift. Noted.',
  },
  drawboard: {
    hawg: -764,
    light: { x: -204, width: 1500 },
    line: 'That wall is for spray paint. The hedgehog on it isn’t me. I asked.',
  },
  personal: {
    hawg: -328,
    light: { x: 2, width: 1450 },
    line: 'Coffee, and the personal stuff. You have to sign in, she likes to know names.',
  },
  temp2: {
    hawg: 519,
    light: { x: 179, width: 1300 },
    line: 'He looks like he’s reading. Press his button and stand back.',
  },
}

/** What he says about a shop he doesn't stop at, once he walks past its marker. */
export const PASSING: Partial<Record<TourTrack, Partial<Record<TourStop, string>>>> = {
  quick: { wardrobe: 'Free outfits. Not on the short tour. Don’t look at them.' },
}
/** Where the short walk ends: next to the closed brown door, clear of Wardrobe 2 and Drawboard. From the last marker. */
export const LAST_STOP = 1580

export const WAITING = [
  'Take your time. I’m only standing here.',
  'I’m a hedgehog, and I’m the fast one?',
  'I’ll just talk to this wall, then.',
]
