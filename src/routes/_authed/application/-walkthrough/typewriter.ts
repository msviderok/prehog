import { TYPE_CPS } from './walkthroughState'

interface Group {
  length: number
  reveal: (characters: number) => void
  onGroupDone?: () => void
}

export function createTypewriter(
  groups: Group[],
  onDone: () => void,
  clock = {
    request: (callback: (time: number) => void) => requestAnimationFrame(callback),
    cancel: (frame: number) => cancelAnimationFrame(frame),
  },
) {
  let frame: number | undefined
  let start: number | undefined
  let index = 0
  let consumed = 0
  let stopped = false

  function cancel() {
    stopped = true
    if (frame !== undefined) clock.cancel(frame)
  }

  function reveal(budget: number) {
    if (stopped) return
    while (index < groups.length) {
      const group = groups[index]!
      const count = Math.min(group.length, budget - consumed)
      group.reveal(count)
      if (count < group.length) return
      consumed += group.length
      index++
      group.onGroupDone?.()
    }
    cancel()
    onDone()
  }

  function tick(now: number) {
    frame = undefined
    start ??= now
    reveal(Math.floor(((now - start) * TYPE_CPS) / 1000))
    if (!stopped) frame = clock.request(tick)
  }

  return {
    start(instant = false) {
      if (instant) reveal(Infinity)
      else frame = clock.request(tick)
    },
    finish: () => reveal(Infinity),
    cancel,
  }
}
