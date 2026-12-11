import { useWalkthrough } from './store'
import type { StopId } from './types'

export function SpeakCaret(props: { for: StopId | 'me' }) {
  const walkthrough = useWalkthrough()
  return (
    <span
      class="aw-caret"
      data-aw-for={props.for}
      data-aw-speaking={walkthrough.speaker() === props.for ? '' : undefined}
      aria-hidden="true"
    />
  )
}
