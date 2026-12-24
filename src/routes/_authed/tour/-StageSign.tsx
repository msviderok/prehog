import { lensOf } from '@/components/game-ui/phone/looks'
import { Aim, codeSeed, QrCode, Years } from '@/components/game-ui/phone/parts'
import { scan } from '@/components/game-ui/phone/scan'
import { createEffect, createSignal, Show } from 'solid-js'
import { useGlobalState } from '../-components/GlobalStateContext'
import { zFor } from '../-components/scene-geometry'
import './-stage-sign.css'
import type { TourStageId } from './-tourStages'

/** The paper on the drawn sign: a code to scan next to the years, and the beam of the phone that reads it. */
export function StageSign(props: { stage: TourStageId; years: string[]; x: number; y: number }) {
  const { gameState, player } = useGlobalState()
  const [paw, setPaw] = createSignal<{ x: number; y: number }>()
  const reading = () => scan.code()?.stage === props.stage
  let paper!: HTMLDivElement

  createEffect(() => {
    if (!reading()) return void setPaw(undefined)
    const sign = paper.getBoundingClientRect()
    const hog = player.ref.getBoundingClientRect()
    const scale = sign.width / paper.offsetWidth
    const lens = lensOf(player.skin())
    setPaw({
      x: (hog.left + hog.width * lens.x - sign.left) / scale,
      y: (hog.top + hog.height * lens.y - sign.top) / scale,
    })
  })

  return (
    <div class="stage-sign" style={{ left: `${props.x}%`, top: `${props.y}%` }}>
      <div ref={paper} class="paper">
        <QrCode seed={codeSeed(props.stage)} />
        <Years years={props.years} />
      </div>
      <Show when={paw()}>
        {(from) => (
          <div
            class="reading"
            data-found={scan.found() ? '' : undefined}
            style={{
              // In front of the hedgehog and everything else on the floor.
              transform: `translateZ(${zFor({ footY: 101, worldUnitY: gameState.scene('tour').static.worldUnitY })}px)`,
            }}
          >
            <svg class="beam" aria-hidden="true">
              <polygon points={`${from().x},${from().y} 4,4 66,72`} />
            </svg>
            <Aim class="corners" />
          </div>
        )}
      </Show>
    </div>
  )
}
