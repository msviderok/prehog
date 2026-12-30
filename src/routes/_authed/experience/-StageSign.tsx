import { lensOf } from '@/components/game-ui/phone/looks'
import { Aim, codeSeed, QrCode, Years } from '@/components/game-ui/phone/parts'
import { scan } from '@/components/game-ui/phone/scan'
import { scanned } from '@/components/game-ui/phone/scanned'
import { CheckIcon, SparklesIcon } from 'lucide-solid'
import { createEffect, createSignal, Show, type ParentProps } from 'solid-js'
import { ON_THE_CURTAIN } from '../-components/encounter-ui/Limelight'
import { useGlobalState } from '../-components/GlobalStateContext'
import { zFor } from '../-components/scene-geometry'
import { beamFrom } from './-beam'
import type { ExperienceStageId } from './-experienceStages'
import './-stage-sign.css'

type Place = { x: number; y: number; /** The hedgehog stands at it, so the light is on it. */ lit?: boolean }

/** The paper lies over the lines of the drawn sign. */
function Sign(props: ParentProps<Place>) {
  return (
    <div
      class="stage-sign"
      style={{
        left: `${props.x}%`,
        top: `${props.y}%`,
        transform: props.lit ? `translateZ(${ON_THE_CURTAIN}px)` : undefined,
      }}
    >
      {props.children}
    </div>
  )
}

/** A code to scan next to the years, and the beam of the phone that reads it. */
export function StageSign(props: Place & { stage: ExperienceStageId; years: string[] }) {
  const { gameState, player } = useGlobalState()
  const [lens, setLens] = createSignal<{ x: number; y: number; hogX: number }>()
  const reading = () => scan.code()?.stage === props.stage
  let paper!: HTMLDivElement
  /** In front of the hedgehog and everything else on the floor, wherever the sign itself is. */
  const front = () =>
    zFor({ footY: 101, worldUnitY: gameState.scene('experience').static.worldUnitY }) - (props.lit ? ON_THE_CURTAIN : 0)

  createEffect(() => {
    if (!reading()) return void setLens(undefined)
    const sign = paper.getBoundingClientRect()
    const hog = player.ref.getBoundingClientRect()
    const scale = sign.width / paper.offsetWidth
    const { x, y } = lensOf(player.skin(), player.facingDirection())
    setLens({
      x: (hog.left + hog.width * x - sign.left) / scale,
      y: (hog.top + hog.height * y - sign.top) / scale,
      hogX: (hog.left + hog.width / 2 - sign.left) / scale,
    })
  })

  return (
    <Sign x={props.x} y={props.y} lit={props.lit}>
      <div ref={paper} class="paper">
        <QrCode seed={codeSeed(props.stage)} />
        <Years years={props.years} />
        <Show when={scanned.has(props.stage)}>
          <span class="stamp" aria-hidden="true">
            <CheckIcon />
          </span>
        </Show>
      </div>
      <Show when={lens()}>
        {(from) => {
          const beam = () => beamFrom(from(), from().hogX)
          return (
            <div
              class="reading"
              data-found={scan.found() ? '' : undefined}
              data-close={beam() ? undefined : ''}
              style={{ transform: `translateZ(${front()}px)` }}
            >
              <Show when={beam()}>
                {(to) => (
                  <svg class="beam" aria-hidden="true">
                    <polygon points={[from(), ...to()].map(({ x, y }) => `${x},${y}`).join(' ')} />
                  </svg>
                )}
              </Show>
              <Aim class="corners" />
            </div>
          )
        }}
      </Show>
    </Sign>
  )
}

/** The last stage is not over yet, so there is nothing to scan. */
export function CapstoneSign(props: Place) {
  return (
    <Sign {...props}>
      <div class="paper capstone">
        <span class="finale" aria-hidden="true">
          <SparklesIcon />
        </span>
        <Years years={['2025', '–…']} />
      </div>
    </Sign>
  )
}
