import { onCleanup } from 'solid-js'
import { useBrowserActions } from './HogLink'

export function HogTerm(props: { text: string; definition: string }) {
  const browser = useBrowserActions()
  let element!: HTMLButtonElement
  const isOpen = () => browser.openTerm()?.element === element
  const show = (delay?: number) => browser.showTerm({ element, definition: props.definition }, delay)

  onCleanup(() => {
    if (isOpen()) browser.hideTerm()
  })

  return (
    <button
      ref={element}
      type="button"
      class="hb-term"
      aria-expanded={isOpen()}
      aria-controls={`hb-termpop-${browser.stageId}`}
      onPointerEnter={() => {
        if (isOpen()) browser.cancelTermTimer()
        else show(150)
      }}
      onPointerLeave={() => browser.hideTerm(isOpen() ? 120 : undefined)}
      onClick={() => (isOpen() ? browser.hideTerm() : show())}
      onFocus={(event) => {
        if (event.currentTarget.matches(':focus-visible')) show()
      }}
      onBlur={() => {
        if (isOpen()) browser.hideTerm()
      }}
    >
      {props.text}
    </button>
  )
}
