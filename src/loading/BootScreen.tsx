import css from './boot.css?raw'
import js from './boot.js?raw'
import idle from '../routes/_authed/-assets/skin_default_idle.png?url'
import walk from '../routes/_authed/-assets/skin_default_walk.png?inline'
import wave from '../routes/_authed/-assets/skin_default_wave.png?inline'

// Hydration leaves this markup alone, so the browser bundle doesn't need a copy of it.
const server = import.meta.env.SSR

/**
 * The loading screen, inlined so it shows before the first app file arrives.
 * `boot.js` owns everything inside `#boot`; Solid only renders the empty box.
 */
export function BootScreen() {
  return (
    <>
      <style innerHTML={server ? css : ''} />
      <div
        id="boot"
        role="progressbar"
        aria-label="Loading the game"
        aria-valuemin="0"
        aria-valuemax="100"
        style={server ? { '--walk': `url(${walk})`, '--wave': `url(${wave})`, '--idle': `url(${idle})` } : undefined}
      />
      <script innerHTML={server ? js : ''} />
    </>
  )
}
