import { boot } from '@/lib/boot'
import { onMount } from 'solid-js'

let revealed = false

/** Stands in while the game starts. The screen itself lives in `src/loading`. */
export function Loading() {
  onMount(() => {
    // Signing in lands here without a page load, after the screen has already gone.
    if (!revealed) boot.show()
  })
  return null
}

/** Once the game has been on screen, nothing may cover it again. */
export function markRevealed() {
  revealed = true
}
