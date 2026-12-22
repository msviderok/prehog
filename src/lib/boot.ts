export type BootVariant = 'street' | 'sign' | 'shutter'
type BootStep = 'spot' | 'outfits' | 'pictures'

declare global {
  interface Window {
    __boot?: {
      show: () => void
      covering: () => boolean
      step: (id: BootStep, done: number, total: number) => void
      filesIn: () => void
      signIn: (open: boolean) => void
      variant: () => BootVariant
      rememberOutfit: () => Promise<void>
      finish: () => void
      revealed: () => Promise<void>
      fail: () => void
    }
  }
}

const screen = () => (typeof window === 'undefined' ? undefined : window.__boot)

/** The app's side of the loading screen in `src/loading/boot.js`. Does nothing on the server. */
export const boot = {
  /** Bring the screen back, e.g. between signing in and the first scene. */
  show: () => screen()?.show(),
  step: (id: BootStep, done: number, total: number) => screen()?.step(id, done, total),
  filesIn: () => screen()?.filesIn(),
  /** The sign-in card is up: make room for it while the rest keeps loading. */
  signIn: (open: boolean) => screen()?.signIn(open),
  /** Which picture is showing. */
  variant: () => screen()?.variant() ?? 'street',
  /** Next load, the hedgehog on the screen wears what the player wears now. */
  rememberOutfit: () => screen()?.rememberOutfit(),
  /** Everything is in: play the run to 100%, then the reveal. */
  finish: () => screen()?.finish(),
  /** Resolves once the screen is gone. */
  revealed: () => screen()?.revealed() ?? Promise.resolve(),
  fail: () => screen()?.fail(),
}
