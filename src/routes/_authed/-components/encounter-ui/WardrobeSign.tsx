import { For, Show, type JSX } from 'solid-js'
import type { AssetElement } from '../scene-geometry'
import { encounterPrefs } from './encounterPrefs'
import { along, quarterTurns, tiles, type Spot } from './wardrobeSignLayout'
import './wardrobe-sign.css'

/*
 * All drawings use scene px: one unit is one px of the street before it is scaled to the screen. The first sign has
 * 176 of them on the wall between the shop window and the next house, the second one only 140.
 */
const HEIGHT = 480
const WORDS = ['Wardrobe', 'Closet'] as const
type Word = (typeof WORDS)[number]

/** The tall sign beside a wardrobe's window. The second wardrobe gets its own drawing, not just another color. */
export function WardrobeSign(props: { active: boolean; second?: boolean; slot: AssetElement }) {
  const width = () => (props.second ? 140 : 176)
  return (
    <div
      data-marquee="wardrobe"
      data-tall
      data-side={props.second ? 'second' : 'first'}
      classList={{ lit: props.active, closet: encounterPrefs.closet() }}
    >
      <svg
        viewBox={`0 0 ${width()} ${HEIGHT}`}
        role="img"
        aria-label={encounterPrefs.closet() ? 'Closet' : 'Wardrobe'}
        style={{ rotate: `${quarterTurns(props.slot.rotate) * -90}deg` }}
        stroke="var(--ink)"
        stroke-width="5"
        stroke-linejoin="round"
        stroke-linecap="round"
      >
        <Show when={props.second} fallback={<Lightbox />}>
          <Banner />
        </Show>
      </svg>
    </div>
  )
}

/* ---------------------------------------------------------------- parts */

/** A board with the thick ink edge the Experience sign has below and to the right. */
function Slab(props: { d: string; fill: string }) {
  return (
    <>
      <path d={props.d} transform="translate(4 7)" fill="var(--ink)" />
      <path d={props.d} fill={props.fill} />
    </>
  )
}

function Bulbs(props: { at: readonly Spot[]; r?: number; from?: number }) {
  const r = () => props.r ?? 7
  return (
    <For each={props.at}>
      {([x, y], i) => (
        <>
          <circle
            class="bulb"
            cx={x}
            cy={y}
            r={r()}
            stroke-width="3.5"
            style={{ '--i': (props.from ?? 0) + i(), '--phase': ((props.from ?? 0) + i()) % 3 }}
          />
          <circle cx={x - r() * 0.34} cy={y - r() * 0.36} r={r() * 0.28} fill="white" stroke="none" />
        </>
      )}
    </For>
  )
}

/** Shows the word of the moment. The other one is turned edge-on, like the back of a card. */
function Turn(props: { x: number; delay?: number; children: (word: Word) => JSX.Element }) {
  return (
    <For each={WORDS}>
      {(word) => (
        <g
          class="turn"
          data-word={word}
          style={{ 'transform-origin': `${props.x}px 0`, '--turn-delay': `${props.delay ?? 0}ms` }}
        >
          {props.children(word)}
        </g>
      )}
    </For>
  )
}

/** Letters on top of each other. They share the height, so the shorter word gets bigger letters. */
function Stacked(props: { word: string; x: number; top: number; bottom: number; max: number }) {
  const letters = () => [...props.word.toUpperCase()]
  const pitch = () => (props.bottom - props.top) / letters().length
  const size = () => Math.min(props.max, pitch() * 1.32)
  return (
    <For each={letters()}>
      {(letter, i) => (
        <text
          x={props.x}
          // Capitals are 0.7em tall.
          y={props.top + pitch() * (i() + 0.5) + size() * 0.35}
          font-size={`${size()}`}
          fill="var(--paper)"
          stroke="none"
        >
          {letter}
        </text>
      )}
    </For>
  )
}

/** "No2" with a raised o. The font has no sign for it. */
function NumberTwo(props: { x: number; y: number; size: number }) {
  return (
    <text x={props.x} y={props.y + props.size * 0.35} font-size={`${props.size}`} fill="var(--ink)" stroke="none">
      N
      <tspan font-size={`${props.size * 0.62}`} dy={props.size * -0.26}>
        o
      </tspan>
      <tspan dy={props.size * 0.26}>2</tspan>
    </text>
  )
}

function Hanger(props: { x: number; y: number; scale?: number; fill?: string }) {
  const d = 'M0 -4V-10Q0 -15 6 -17Q12 -20 9 -27Q5 -33 -2 -30Q-7 -28 -7 -23M0 -4L36 15Q41 21 33 22H-33Q-41 21 -36 15Z'
  return (
    <g transform={`translate(${props.x} ${props.y}) scale(${props.scale ?? 1})`} fill="none">
      <path d={d} stroke-width="14" />
      <path d={d} stroke={props.fill ?? 'var(--gold)'} stroke-width="6" />
    </g>
  )
}

const STAR = 'M0 -17L5 -5.5L17.5 -4L8 4.5L10.5 17L0 10.5L-10.5 17L-8 4.5L-17.5 -4L-5 -5.5Z'

/* ---------------------------------------------------------------- the first sign: stacked lightboxes */

function Tile(props: { glyph: string; ink: string; size: number }) {
  return (
    <Show
      when={props.glyph.length > 1}
      fallback={
        <text y={props.size * 0.35} font-size={`${props.size}`} fill={props.ink} stroke="none">
          {props.glyph}
        </text>
      }
    >
      <Show
        when={props.glyph === 'hanger'}
        fallback={<path d={STAR} transform="scale(0.95)" fill="var(--coral)" stroke-width="4.5" />}
      >
        <Hanger x={0} y={3} scale={0.62} fill="var(--coral)" />
      </Show>
    </Show>
  )
}

const FACES = [
  ['var(--paper)', 'var(--deep)'],
  ['var(--gold)', 'var(--ink)'],
  ['var(--face)', 'var(--paper)'],
  ['var(--coral)', 'var(--ink)'],
] as const

/** Square boxes on two rods. Every box turns on its own when the word changes. */
function Lightbox() {
  const boxes = Array.from({ length: 8 }, (_, i) => ({ i, y: 77 + i * 51, tilt: i % 2 ? 4 : -4 }))
  return (
    <>
      <g fill="none">
        <path d="M66 40V472M110 40V472" stroke-width="13" />
        <path d="M66 40V472M110 40V472" stroke="var(--iron)" stroke-width="5" />
        <For each={boxes}>{({ i, y }) => <path d={i % 2 ? `M20 ${y}H88` : `M156 ${y}H88`} stroke-width="7" />}</For>
      </g>
      <Hanger x={88} y={26} />
      <Bulbs at={boxes.map(({ i, y }) => [i % 2 ? 20 : 156, y] as const)} r={9} />
      <For each={boxes}>
        {({ i, y, tilt }) => {
          const [fill, ink] = FACES[i % 4]!
          return (
            <g transform={`translate(88 ${y}) rotate(${tilt})`}>
              <Slab d="M-38 -23H38Q42 -23 42 -19V19Q42 23 38 23H-38Q-42 23 -42 19V-19Q-42 -23 -38 -23Z" fill={fill} />
              <Turn x={0} delay={i * 45}>
                {(word) => <Tile glyph={tiles(word)[i]!} ink={ink} size={50} />}
              </Turn>
            </g>
          )
        }}
      </For>
    </>
  )
}

/* ---------------------------------------------------------------- the second sign: a banner */

function Pole(props: { from: number; to: number; y: number }) {
  return (
    <>
      <path d={`M${props.from} ${props.y}H${props.to}`} stroke-width="17" />
      <path d={`M${props.from} ${props.y}H${props.to}`} stroke="var(--iron)" stroke-width="8" />
      <circle cx={props.from} cy={props.y} r="9" fill="var(--gold)" />
      <circle cx={props.to} cy={props.y} r="9" fill="var(--gold)" />
    </>
  )
}

/** A long pennant with one point, a zigzag cap and a tassel. */
function Banner() {
  const flags = Array.from({ length: 5 }, (_, i) => 8 + i * 24)
  return (
    <>
      <path d="M68 440V462" stroke-width="10" />
      <path d="M58 456H78L82 478H54Z" fill="var(--coral)" />
      <Pole from={10} to={126} y={18} />
      <Slab d="M14 40H122V392L68 452L14 392Z" fill="var(--deep)" />
      <path d="M25 60V388L68 436L111 388V60" fill="none" stroke="var(--coral)" stroke-width="5" />
      <Turn x={68}>{(word) => <Stacked word={word} x={68} top={72} bottom={374} max={64} />}</Turn>
      <Bulbs
        r={6}
        at={along(
          [
            [26, 86],
            [26, 384],
          ],
          11,
        )}
      />
      <Bulbs
        r={6}
        from={11}
        at={along(
          [
            [110, 86],
            [110, 384],
          ],
          11,
        )}
      />
      <For each={flags}>
        {(x, i) => (
          <path d={`M${x} 22H${x + 24}V50L${x + 12} 70L${x} 50Z`} fill={i() % 2 ? 'var(--paper)' : 'var(--gold)'} />
        )}
      </For>
      <circle cx="68" cy="402" r="25" fill="var(--gold)" />
      <NumberTwo x={68} y={403} size={30} />
    </>
  )
}
