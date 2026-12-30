export const NATIVE_TOOLTIP_DELAY_MS = 1000

export interface TooltipPosition {
  text: string
  x: number
  y: number
}

export function NativeTooltip(props: { tooltip: TooltipPosition; viewport: HTMLDivElement }) {
  const position = (element: HTMLDivElement) => {
    queueMicrotask(() => {
      if (!element.isConnected) return
      const { viewport, tooltip } = props
      element.style.left = `${Math.max(0, Math.min(tooltip.x, viewport.clientWidth - element.offsetWidth))}px`
      element.style.top = `${Math.max(0, Math.min(tooltip.y, viewport.clientHeight - element.offsetHeight))}px`
      element.style.visibility = 'visible'
    })
  }
  return (
    <div class="hb-ntip" role="tooltip" ref={position} style={{ visibility: 'hidden' }}>
      {props.tooltip.text}
    </div>
  )
}
