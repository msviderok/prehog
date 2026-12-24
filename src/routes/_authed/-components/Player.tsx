import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { PawPhone } from '@/components/game-ui/phone/looks'
import { Tooltip, TooltipPopup, TooltipPortal, TooltipPositioner } from '@/components/ui/tooltip'
import { api } from '@/convex/api'
import type { Id } from '@/convex/dataModel'
import { DEFAULT_HAT_INDEX, DEFAULT_SKIN_INDEX, INTERPOLATION_DELAY_MS, SKINS_BY_INDEX } from '@/lib/constants'
import { useStableQuery } from '@/lib/useStableQuery'
import { cn } from 'cn'
import { useMutation, useQuery } from 'convex-solidjs'
import { createEffect, createMemo, on, onMount, type ComponentProps, type ParentProps } from 'solid-js'
import { Portal } from 'solid-js/web'
import { useGlobalState } from './GlobalStateContext'
import { paintPlayer } from './paintPlayer'
import { PlayerBehind } from './PlayerBehind'
import { useSceneContext } from './Scene.context'
import { createInteractiveNode } from './interactive-layer/createInteractiveNode'

interface Props<MyPlayer extends boolean | undefined> extends Pick<ComponentProps<'div'>, 'ref' | 'class'> {
  myPlayer?: MyPlayer
  player: CommonPlayerProps<MyPlayer extends true ? MyPlayerAction : OtherPlayerAction>
}

function PlayerDiv<MyPlayer extends boolean | undefined>(props: ParentProps<Props<MyPlayer>>) {
  return (
    <div
      ref={props.ref}
      class={cn('player player-with-hat', props.class)}
      data-me={props.myPlayer}
      data-layout-id={props.myPlayer ? 'my-player' : undefined}
      data-is-admin={props.player.isAdmin()}
      data-direction={props.player.facingDirection() === 'left' ? -1 : 1}
      data-is-walking={+props.player.isWalking()}
      data-is-running={+props.player.isRunning()}
      data-action={props.player.action()}
      data-hat={props.player.hat()}
      data-skin={SKINS_BY_INDEX[props.player.skin()]}
      data-phone={props.player.phoneOut()}
    >
      <div class="player-hop-shadow" aria-hidden="true" />
      <PawPhone skin={props.player.skin()} look={props.player.phone()} />
      {props.children}
    </div>
  )
}

export const Player = {
  Me() {
    const { player, interaction } = useGlobalState()
    return (
      <Portal mount={interaction.hostRef() ?? player.renderedSlotRef()} ref={(el) => el.classList.add('transform-3d')}>
        <PlayerDiv myPlayer ref={player.ref} player={player}>
          <PlayerBehind />
        </PlayerDiv>
      </Portal>
    )
  },

  Other(props: { id: Id<'users'> }) {
    const { gameState } = useGlobalState()
    const scene = useSceneContext()

    const { data: userProfile } = useQuery(api.users.getProfile, { userId: props.id })
    const { data: actionsBatch } = useQuery(api.gameState.getPlayerBatch, { userId: props.id })
    const { data: state } = useStableQuery(api.gameState.getPlayerGameState, { userId: props.id })
    const { data: isAdmin } = useQuery(
      api.gameState.isUserAdmin,
      { userId: props.id },
      { keepPreviousData: true, initialData: false },
    )

    const otherPlayer = createInteractiveNode(props.id, 'player', {
      x: 0,
      y: 0,
      slot: undefined,
      ref: undefined as any,
      batchQueue: [],
      facingDirection: createMemo(() => state()?.movementDir ?? 'right'),
      isAdmin: createMemo(() => isAdmin() ?? false),
      isWalking: createMemo(() => state()?.isWalking ?? false),
      isRunning: createMemo(() => state()?.isRunning ?? false),
      hat: createMemo(() => state()?.hat ?? DEFAULT_HAT_INDEX),
      skin: createMemo(() => state()?.skin ?? DEFAULT_SKIN_INDEX),
      phone: createMemo(() => state()?.phone ?? 0),
      phoneOut: createMemo(() => (state()?.phoneOut ? 'down' : undefined)),
      action: createMemo(() => 'idle' as const),
      isJumping: createMemo(() => false),
    })

    const getInitialState = useMutation(api.gameState.getInitialState)

    createEffect(on(actionsBatch, (b) => b && otherPlayer.data.batchQueue.push(...b.batch)))

    onMount(() => {
      const staticCache = gameState.scene(scene).static
      void getInitialState.mutate({ userId: props.id }).then((s) => {
        const { data, hitbox } = otherPlayer
        if (data.batchQueue[0] && data.batchQueue[0].t <= Date.now() - INTERPOLATION_DELAY_MS) return
        const { geometry, worldUnitX } = staticCache
        const point = geometry.move({ x: s.x ?? geometry.spawn().x, y: s.y ?? geometry.spawn().y }, { x: 0, y: 0 })
        Object.assign(data, point)
        Object.assign(hitbox, geometry.footBox(point))
        paintPlayer(data.ref, data.slot, point, `${Math.round(point.x * worldUnitX)}px`, staticCache)
      })
    })

    return (
      <>
        <Tooltip variant="action" open={otherPlayer.collided()}>
          <TooltipPortal>
            <TooltipPositioner anchor={otherPlayer.data.ref} side="top" align="center">
              <TooltipPopup>
                <KeycapButton.Keycap
                  onPress={() => {
                    console.log('Interact with', userProfile()?.fullname ?? 'USER_FULLNAME')
                  }}
                />
              </TooltipPopup>
            </TooltipPositioner>
          </TooltipPortal>
        </Tooltip>

        <div class="pass-pointer transform-3d" data-player-slot ref={(el) => (otherPlayer.data.slot = el)}>
          <PlayerDiv ref={(el) => (otherPlayer.data.ref = el)} player={otherPlayer.data} />
        </div>
      </>
    )
  },
}
