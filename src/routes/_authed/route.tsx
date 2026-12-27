import { engine } from '@/components/game-ui/engine'
import { GameUI } from '@/components/game-ui/GameUI'
import { api } from '@/convex/api'
import { boot } from '@/lib/boot'
import { guest } from '@/lib/guest'
import { sceneTravel } from '@/lib/sceneTravel'
import { Loading } from '@/routes/_authed/-components/Loading'
import { createFileRoute, Outlet, redirect } from '@tanstack/solid-router'
import { cn } from 'cn'
import { lazy, Show, Suspense } from 'solid-js'
import { GameEngine } from './-components/GlobalStateProvider'

const EngineBoard = lazy(() => import('./-components/EngineBoard'))

export const Route = createFileRoute('/_authed')({
  staticData: { scene: null },
  async beforeLoad({ context, matches, location }) {
    if (matches.some((m) => m.staticData.scene && m.staticData.scene === sceneTravel.to())) return

    // Guests can explore the street, Experience (`tour`), and `application`; other doors require an account.
    if (guest.playing()) {
      boot.step('spot', 2, 3)
      if (!matches.some((m) => m.staticData.scene && guest.canVisit(m.staticData.scene)))
        throw redirect({ to: '/main' })
      return
    }

    const { scene } = await context.convexHttpClient.query(api.gameState.currentScene)
    boot.step('spot', 2, 3)
    const currentPage = matches.find((m) => m.staticData.scene === scene)
    if (!currentPage) {
      const keepEditor = import.meta.env.DEV && new URLSearchParams(location.searchStr).has('engine')
      throw redirect({ to: `/${scene}` as any, search: keepEditor ? true : undefined })
    }
  },
  pendingComponent: Loading,
  component() {
    return (
      <GameEngine>
        <div data-game-frame class="contents">
          <main
            class={cn(
              'flex h-dvh max-h-dvh min-h-dvh w-screen max-w-screen min-w-screen items-center justify-center overflow-hidden',
            )}
          >
            <Show when={engine.isOpen()}>
              <Suspense>
                <EngineBoard />
              </Suspense>
            </Show>
            <Outlet />
          </main>
          <GameUI />
        </div>
      </GameEngine>
    )
  },
})
