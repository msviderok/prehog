import { engine } from '@/components/game-ui/engine'
import { createEffect, onCleanup, Show } from 'solid-js'
import { framing } from '../../-components/framing/framing'
import { useGlobalState } from '../../-components/GlobalStateContext'
import { introGuide } from '../../-components/introGuide'
import { filmGrain } from './filmGrain'
import './tour-cinema.css'

/** The walk is a film: bars above and below the street, and grain on the picture. Dialogs get the whole screen back. */
export function TourCinema() {
  const { interaction } = useGlobalState()
  const rolling = () => introGuide.active() && !interaction.isActive() && !engine.isEditing()
  const shown = () => filmGrain.previewing() || (rolling() && framing.layout()?.variant === 'full')
  createEffect(() => framing.barsTo(rolling()))
  onCleanup(() => framing.barsTo(false))
  // Ready before the walk starts.
  const early = setTimeout(noise, 1500)
  onCleanup(() => clearTimeout(early))
  return (
    <Show when={shown() && filmGrain.amount() > 0}>
      <div class="film" data-preview={filmGrain.previewing() ? '' : undefined} aria-hidden="true">
        <div class="grain" style={{ 'background-image': `url(${noise()})`, opacity: filmGrain.amount() / 100 }} />
      </div>
    </Show>
  )
}

const SIZE = 256
let tile: string | undefined
/** A tile of black and white specks, made once. Transparent, so laying it over the street costs no blending. */
function noise() {
  if (tile) return tile
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context) return ''
  const image = context.createImageData(SIZE, SIZE)
  for (let at = 0; at < image.data.length; at += 4) {
    const value = Math.random() + Math.random() - 1
    image.data.fill(value > 0 ? 255 : 0, at, at + 3)
    image.data[at + 3] = Math.abs(value) * 255
  }
  context.putImageData(image, 0, 0)
  return (tile = canvas.toDataURL())
}
