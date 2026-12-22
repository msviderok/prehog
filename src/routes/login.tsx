import { PingButton } from '@/components/game-ui/PingButton'
import { api } from '@/convex/api'
import { env } from '@/env'
import { boot } from '@/lib/boot'
import { guest } from '@/lib/guest'
import '@/loading/signin.css'
import { warmScene } from '@/routes/_authed/-components/liveScene'
import { preloadPlayerSkins } from '@/routes/_authed/-components/preloadPlayerSkins'
import { createFileRoute, useLocation, useRouter } from '@tanstack/solid-router'
import { SignIn, useAuth, useClerk } from 'clerk-solidjs-tanstack-start'
import { setupConvexHttp } from 'convex-solidjs'
import { createEffect, createMemo, createSignal, onCleanup, onMount, Show } from 'solid-js'

export const Route = createFileRoute('/login')({
  staticData: { scene: null },
  component: RouteComponent,
})

/** The sign-in card, mounted in the loading screen's picture while the game keeps loading. */
function RouteComponent() {
  const auth = useAuth()
  const clerk = useClerk()
  const router = useRouter()
  const location = useLocation()

  // Back from Google or GitHub, Clerk only needs a moment. Show the form only if it needs more.
  const [waitedForClerk, setWaitedForClerk] = createSignal(false)
  const returning = () => location().hash.includes('sso-callback') && !waitedForClerk()
  const [entering, setEntering] = createSignal(false)
  const open = createMemo(() => auth.isLoaded() && !auth.isSignedIn() && !returning() && !entering())

  function playAsGuest() {
    guest.takePass()
    setEntering(true)
    router.navigate({ to: '/main' }).catch((error: unknown) => {
      console.error('Could not start the guest game', error)
      setEntering(false)
    })
  }

  const [screen, setScreen] = createSignal(boot.variant())

  onMount(() => {
    boot.show()
    setScreen(boot.variant())
    const timer = setTimeout(() => setWaitedForClerk(true), 6000)
    onCleanup(() => clearTimeout(timer))
  })
  createEffect(() => boot.signIn(open()))
  onCleanup(() => boot.signIn(false))

  // Temporary, for checking: /login?signout shows the card in a browser that is already signed in.
  // Clerk's form leaves the page when it sees a session, so it has to wait for the sign-out.
  const [cardReady, setCardReady] = createSignal(
    !(import.meta.env.DEV && new URLSearchParams(window.location.search).has('signout')),
  )
  let signingOut = false
  createEffect(() => {
    if (cardReady() || !auth.isLoaded()) return
    if (!auth.isSignedIn()) setCardReady(true)
    else if (!signingOut) {
      signingOut = true
      void clerk().signOut({ redirectUrl: `/login?loader=${screen()}` })
    }
  })

  // Start once the form has what it needs, so the game's files don't slow it down.
  let started = false
  createEffect(() => {
    if (!auth.isLoaded() || started) return
    started = true
    const convex = setupConvexHttp(env.VITE_CONVEX_URL)
    void preloadPlayerSkins()
    warmScene(
      'main',
      async () => {
        await Promise.all(
          (['/_authed', '/_authed/main/'] as const).map((id) => router.loadRouteChunk(router.routesById[id])),
        )
        boot.filesIn()
      },
      (key) => convex.query(api.layoutPublishing.live, { key }),
      (done, total) => boot.step('pictures', done, total),
    ).loaded.catch((error: unknown) => console.warn('Could not load the game ahead of sign-in', error))
  })

  return (
    <div id="signin" data-open={open() ? '' : undefined} data-screen={screen()}>
      <div class="mount">
        <div class="fixings" />
        <div class="card">
          <div class="stock" />
          <Show when={cardReady()}>
            <SignIn
              withSignUp
              appearance={{ layout: { socialButtonsVariant: 'blockButton', socialButtonsPlacement: 'bottom' } }}
            />
          </Show>
        </div>
        <div class="extras">
          <button type="button" class="extra" onClick={playAsGuest}>
            Play as guest
          </button>
          <PingButton scene="login" note="above" class="extra" />
        </div>
      </div>
    </div>
  )
}
