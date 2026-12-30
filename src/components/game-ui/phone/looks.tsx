import { SKINS_BY_INDEX } from '@/lib/constants'
import { For, Show, type JSX } from 'solid-js'
import brick from './frames/brick.png'
import homebody from './frames/homebody.png'
import island from './frames/island.png'
import notch from './frames/notch.png'
import pinhole from './frames/pinhole.png'
import planet from './frames/planet.png'

/**
 * The phones, the logo, and the small phone in the paw. The colors of a look are in `phone.css` under `[data-look]`.
 * `ihog` is what everybody has. The number of a look is stored per player, so new ones go to the end.
 *
 * The pixel frames are from https://ashizian.itch.io/pixelized-phone, CC0.
 */
export type Look = {
  id: string
  name: string
  /** A picture with a hole for the screen. `bezel` has a chin with room for the buttons, `edge` is all screen. */
  frame?: { src: string; kind: 'bezel' | 'edge' }
  /** Opens like a book, see `DuoCase.tsx`. Where it has no room for that it is a plain phone. */
  duo?: true
  Face?: () => JSX.Element
  Extras?: () => JSX.Element
}

const Ear = (props: { side: 'left' | 'right' }) => (
  <svg viewBox="0 0 60 50" style={{ top: '-21px', [props.side]: '44px', width: '60px' }}>
    <path d="M6 48C2 16 14 4 30 4S58 16 54 48Z" fill="var(--ph-hedgehog-body)" stroke="#000" stroke-width="4" />
    <path d="M19 48C18 28 22 20 30 20S42 28 41 48Z" fill="var(--body-edge)" />
  </svg>
)

const Wing = (props: { side: 'left' | 'right' }) => (
  <svg
    viewBox="0 0 60 220"
    style={{ top: '120px', [props.side]: '-31px', width: '60px', scale: props.side === 'right' ? '-1 1' : undefined }}
  >
    <path
      d="M56 4C22 22 6 62 4 116L20 104C14 134 16 158 24 182L36 162C38 184 44 202 56 216Z"
      fill="var(--body)"
      stroke="#000"
      stroke-width="4"
      stroke-linejoin="round"
    />
    <path
      d="M50 60C36 72 28 90 24 108M52 110C44 122 39 140 37 158"
      fill="none"
      stroke="var(--body-edge)"
      stroke-width="5"
      stroke-linecap="round"
    />
  </svg>
)

const top = (y: number, width: number, height: number) =>
  ({ top: `${y}px`, left: '50%', width: `${width}px`, height: `${height}px`, translate: '-50% 0' }) as const

export const LOOKS: readonly [Look, ...Look[]] = [
  { id: 'ihog', name: 'iHog' },
  {
    id: 'hog',
    name: 'Hog Phone',
    Face: () => (
      <svg viewBox="0 0 100 18" style={top(12, 100, 18)}>
        <path d="M22 9H78" stroke="#000" stroke-width="5" stroke-linecap="round" />
        <circle cx="6" cy="9" r="5" />
        <circle cx="94" cy="9" r="5" />
      </svg>
    ),
    Extras: () => (
      <>
        <svg width="100%" height="100%" style={{ inset: '0' }}>
          <defs>
            <pattern id="hog-spines" width="30" height="38" patternUnits="userSpaceOnUse">
              <path
                d="M30 -2 3 20 30 40Z"
                fill="var(--body-edge)"
                stroke="#000"
                stroke-width="3"
                stroke-linejoin="round"
              />
            </pattern>
          </defs>
          <g transform="translate(-22 62)">
            <rect width="30" height="78%" fill="url(#hog-spines)" />
          </g>
        </svg>
        <Ear side="left" />
        <Ear side="right" />
      </>
    ),
  },
  {
    id: 'post',
    name: 'Post Phone',
    Face: () => (
      <svg viewBox="0 0 170 16" style={top(12, 170, 16)}>
        <rect x="2" y="2" width="166" height="12" rx="6" fill="var(--body-edge)" stroke="#000" stroke-width="3" />
        <path d="M14 8H156" stroke="#000" stroke-width="4" stroke-linecap="round" />
      </svg>
    ),
    Extras: () => (
      <svg viewBox="0 0 40 96" style={{ top: '92px', left: '-36px', width: '40px', scale: '-1 1' }}>
        <path d="M2 92V6" stroke="#000" stroke-width="12" />
        <path d="M2 92V6" stroke="var(--ph-grey)" stroke-width="5" />
        <path d="M4 5H36V34H4Z" fill="var(--primary)" stroke="#000" stroke-width="4" stroke-linejoin="round" />
      </svg>
    ),
  },
  {
    id: 'hawk',
    name: 'Hawk Phone',
    Face: () => (
      <svg viewBox="0 0 120 30" style={top(7, 120, 30)}>
        <g stroke="#000" stroke-width="3" fill="var(--ph-mustard-yellow)">
          <circle cx="34" cy="16" r="10" />
          <circle cx="86" cy="16" r="10" />
        </g>
        <circle cx="37" cy="17" r="4" />
        <circle cx="83" cy="17" r="4" />
        <path d="M14 3 50 12M106 3 70 12" stroke="#000" stroke-width="6" stroke-linecap="round" />
      </svg>
    ),
    Extras: () => <For each={['left', 'right'] as const}>{(side) => <Wing side={side} />}</For>,
  },
  { id: 'brick', name: 'Brick', frame: { src: brick, kind: 'bezel' } },
  { id: 'planet', name: 'Planet', frame: { src: planet, kind: 'bezel' } },
  { id: 'homebody', name: 'Homebody', frame: { src: homebody, kind: 'bezel' } },
  { id: 'island', name: 'Island', frame: { src: island, kind: 'edge' } },
  { id: 'pinhole', name: 'Pinhole', frame: { src: pinhole, kind: 'edge' } },
  { id: 'notch', name: 'Notch', frame: { src: notch, kind: 'edge' } },
  { id: 'duo-night', name: 'Doo-Oh Night Sky', duo: true },
  { id: 'duo-white', name: 'Doo-Oh Star White', duo: true },
]
export const lookOf = (index: number | undefined) => LOOKS[index ?? 0] ?? LOOKS[0]

/** The notch of the iHog is made of spikes. */
export const Notch = (props: { stretch?: boolean }) => (
  <svg viewBox="0 0 132 27" aria-hidden="true" preserveAspectRatio={props.stretch ? 'none' : undefined}>
    <path d="M0 0H132L125 8 119 5 114 15 106 11 101 21 92 16 86 26 78 20 66 27 54 20 46 26 40 16 31 21 26 11 18 15 13 5 7 8Z" />
  </svg>
)

const LOGO = 'M3 25 1 19l4-1-3-6 5 1-1-7 5 4 2-7 4 5 5-4 1 6 5-1-2 5 4 4-1 3 2 3-3 2Z'
export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d={LOGO} />
  </svg>
)

/** The top left corner of the phone in the paw, in the 80 x 80 px of a picture of the player. */
const PAW = { hog: [58, 46], dyno: [61, 44], robohog: [57, 45], spidey: [58, 45], ghost: [57, 38] } as const
const pawOf = (skin: number) => PAW[SKINS_BY_INDEX[skin] ?? 'hog']

/** Where the camera of the phone is while it scans, as a share of the player. `player.css` lifts it by 5.9px. */
export const lensOf = (skin: number, facing: FacingDirection = 'right') => {
  const [x, y] = pawOf(skin)
  const fromLeft = (x + 8) / 80
  return { x: facing === 'left' ? 1 - fromLeft : fromLeft, y: (y - 2) / 80 }
}

/** Drawn in 10 x 15 px. */
const SmallPhone = () => (
  <>
    <path d="M1 0h8v1h1v13h-1v1h-8v-1h-1v-13h1z" />
    <path d="M1 1h8v13h-8z" fill="var(--body)" />
    <path d="M2 2h6v8h-6z" fill="var(--ph-light-cornflower-blue)" />
    <path d="M4 11h2v2h-2z" />
  </>
)

/** Open and from behind: the cameras on the left, the small screen on the right. */
const DuoPicture = (props: { look: Look }) => (
  <svg class="hog-look h-14! w-auto!" viewBox="0 0 80 58" aria-hidden="true" data-look={props.look.id}>
    <g stroke="#000" stroke-width="2.5">
      <path d="M40 2H11Q2 2 2 11V47Q2 56 11 56H40Z" fill="var(--body)" />
      <path d="M40 2H69Q78 2 78 11V47Q78 56 69 56H40Z" fill="var(--ph-light-cornflower-blue)" />
      <rect x="5.5" y="5.5" width="25" height="12" rx="6" fill="var(--body-edge)" stroke-width="1.5" />
    </g>
    <circle cx="11.5" cy="11.5" r="4" />
    <circle cx="20.5" cy="11.5" r="4" />
    <circle cx="71" cy="9" r="2.5" />
    <svg x="13" y="26" width="16" height="16" viewBox="0 0 32 32" fill="var(--body-edge)">
      <path d={LOGO} />
    </svg>
  </svg>
)

/** What a look looks like, to pick one. */
export const LookPicture = (props: { look: Look }) => (
  <Show
    when={props.look.frame}
    fallback={
      <Show when={!props.look.duo} fallback={<DuoPicture look={props.look} />}>
        <svg
          class="hog-look h-14! w-auto!"
          viewBox="0 0 10 15"
          shape-rendering="crispEdges"
          aria-hidden="true"
          data-look={props.look.id}
        >
          <SmallPhone />
        </svg>
      </Show>
    }
  >
    {(frame) => <img class="h-14 w-auto rounded-md bg-ph-pure-white" src={frame().src} alt="" />}
  </Show>
)

/** The small phone. It sits over the paw of every skin and moves with the player, see `player.css`. */
export const PawPhone = (props: { skin: number; look: number }) => {
  const at = () => pawOf(props.skin)
  return (
    <svg
      class="hog-paw"
      viewBox="0 0 80 80"
      shape-rendering="crispEdges"
      aria-hidden="true"
      data-surface="scenery"
      data-look={lookOf(props.look).id}
    >
      <g transform={`translate(${at()[0]} ${at()[1]})`}>
        <SmallPhone />
      </g>
    </svg>
  )
}
