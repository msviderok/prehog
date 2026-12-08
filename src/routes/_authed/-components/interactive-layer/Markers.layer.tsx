import { SOUNDS } from '@/audio'
import { createEffect, on } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { SlotLayer } from './Slot.layer'

export function MarkersLayer() {
  const { player } = useGlobalState()

  createEffect(
    on(
      () => player.isLocked(),
      (isLocked, wasLocked) => {
        if (wasLocked === true && isLocked === false) {
          SOUNDS.effects.markerPop.play()
        }
      },
    ),
  )

  return <SlotLayer type="marker" />
}
