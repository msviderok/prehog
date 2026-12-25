type Held = { id: number; run: FrameRequestCallback }

/**
 * Stops everything that moves, like a debugger that waits at a breakpoint. The page's own clock stands still, so
 * whatever is halfway goes on from there and nothing jumps. `real` keeps ticking, for whoever has to work meanwhile.
 */
function createFreeze() {
  const page = typeof window === 'undefined' ? undefined : window
  const now = page ? page.performance.now.bind(page.performance) : () => 0
  const request = page ? page.requestAnimationFrame.bind(page) : () => 0
  const cancel = page ? page.cancelAnimationFrame.bind(page) : () => {}
  let since: number | undefined
  /** How long the page has been standing still, in total. */
  let lost = 0
  let next = -1
  let held: Held[] = []
  let stopped: Animation[] = []
  let videos: HTMLVideoElement[] = []
  let patched = false

  function patch() {
    if (!page || patched) return
    patched = true
    page.performance.now = () => (since ?? now()) - lost
    page.requestAnimationFrame = (run) => {
      if (since === undefined) return request((time) => run(time - lost))
      held.push({ id: next, run })
      return next--
    }
    page.cancelAnimationFrame = (id) => {
      if (id < 0) held = held.filter((one) => one.id !== id)
      else cancel(id)
    }
  }

  return {
    real: { now, request, cancel },
    on: () => since !== undefined,
    /** `spare` says which elements go on. */
    start(spare: (target: Element | null) => boolean) {
      if (!page || since !== undefined) return
      patch()
      since = now()
      document.documentElement.toggleAttribute('data-frozen', true)
      stopped = document.getAnimations().filter(
        (animation) =>
          // The attribute stops the ones from stylesheets, those that start later too.
          !(animation instanceof CSSAnimation) &&
          animation.playState === 'running' &&
          !spare(animation.effect instanceof KeyframeEffect ? animation.effect.target : null),
      )
      for (const animation of stopped) animation.pause()
      videos = [...document.querySelectorAll('video')].filter((video) => !video.paused)
      for (const video of videos) video.pause()
    },
    stop() {
      if (since === undefined) return
      lost += now() - since
      since = undefined
      document.documentElement.removeAttribute('data-frozen')
      for (const animation of stopped) if (animation.playState === 'paused') animation.play()
      for (const video of videos) void video.play().catch(() => {})
      const waiting = held
      stopped = []
      videos = []
      held = []
      // Ids stay negative for whoever still wants to cancel, so they are run together in the next frame.
      if (waiting.length) {
        held = waiting
        request((time) => {
          const due = held
          held = []
          for (const { run } of due) run(time - lost)
        })
      }
    },
  }
}

export const freeze = createFreeze()

// The engine's bundle is built to use this clock instead of the page's, see `engine/build.mjs`.
Object.assign(globalThis, { prehogClock: freeze.real })
