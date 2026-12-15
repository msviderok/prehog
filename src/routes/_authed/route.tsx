import { GameUI } from '@/components/game-ui/GameUI'
import { api } from '@/convex/api'
import { Loading } from '@/routes/_authed/-components/Loading'
import { createFileRoute, Outlet, redirect } from '@tanstack/solid-router'
import { cn } from 'cn'
import { GameEngine } from './-components/GlobalStateProvider'

export const Route = createFileRoute('/_authed')({
  staticData: { scene: null },
  async beforeLoad({ context, matches, location }) {
    const { scene } = await context.convexHttpClient.query(api.gameState.currentScene)
    const currentPage = matches.find((m) => m.staticData.scene === scene)
    if (!currentPage) {
      const keepEditor = import.meta.env.DEV && new URLSearchParams(location.searchStr).has('engine')
      throw redirect({ to: `/${scene}` as any, search: keepEditor ? true : undefined })
    }
  },
  pendingComponent() {
    return <Loading type="clerk" />
  },
  component() {
    return (
      <GameEngine>
        <div data-game-frame class="contents">
          <main
            class={cn(
              'flex h-dvh max-h-dvh min-h-dvh w-screen max-w-screen min-w-screen items-center justify-center overflow-hidden',
            )}
          >
            <Outlet />
          </main>
          <GameUI />
        </div>
      </GameEngine>
    )
  },
})
