import { createPolygonClipPath } from '@/lib/utils'
import type { Assets } from '@/routeAssets.gen'
import { useMatches } from '@tanstack/solid-router'
import { cn } from 'cn'
import { For, splitProps, type ComponentProps, type JSX } from 'solid-js'
import { Asset, type AssetProps } from './Asset'
import { useGlobalState } from './GlobalStateContext'
import { Player } from './Player'
import { SceneContext, useSceneContext } from './Scene.context'
import { sceneSettings } from '../application/-walkthrough/scene-settings'
import { DialogLayer } from './interactive-layer/Dialog.layer'
import { MarkersLayer } from './interactive-layer/Markers.layer'
import { PopoverLayer } from './interactive-layer/Popover.layer'
import { SlotLayer } from './interactive-layer/Slot.layer'

export function Root(props: { children: JSX.Element }) {
  const { scene, interaction } = useGlobalState()
  const sceneName = useMatches({
    select: (matches) => [...matches].reverse().find((m) => m.staticData.scene)!.staticData.scene,
  })

  return (
    <SceneContext.Provider value={sceneName() as any}>
      <div
        data-viewport
        class="relative box-content h-(--real-scene-height) w-min overflow-hidden [view-transition-name:scene]"
      >
        <div data-scaled-box class="relative z-1 box-content h-(--real-scene-height) w-(--real-scene-width)">
          <div
            data-scrollable-scene
            class="h-(--original-scene-height) w-(--original-scene-width) origin-top-left scale-(--scale)"
          >
            <div data-scene ref={(el) => (scene.ref = el)} class="relative z-1 size-full">
              {props.children}
            </div>
          </div>
        </div>

        <div
          data-dialog-slot
          class={cn(
            'fixed top-[calc((100%-var(--real-scene-height))/2)] left-0 z-0 flex h-(--real-scene-height) w-full items-center justify-center',
            interaction.isActive() && 'z-1',
          )}
        >
          <div ref={scene.setViewportRef} class="scale-(--scale)" />
        </div>
      </div>
    </SceneContext.Provider>
  )
}

export function Elements(props: { children: JSX.Element }) {
  const { scene } = useGlobalState()
  return (
    <div ref={(el) => (scene.elementsContainerRef = el)} class="absolute top-0 left-0 z-2 size-[inherit] transform-3d">
      {props.children}
    </div>
  )
}

export function Background<K extends keyof Assets, A extends keyof Assets[K]>(props: AssetProps<K, A>) {
  const { scene } = useGlobalState()
  const [local, rest] = splitProps(props, ['ref', 'class'])
  return (
    <>
      <Asset
        ref={(el) => {
          scene.backgroundRef = el
          typeof local.ref === 'function' ? local.ref(el) : (local.ref = el)
        }}
        class={cn('relative size-[inherit] bg-background', local.class)}
        {...rest}
      />
      <BackdropLayers />
    </>
  )
}

export function BareBackground(props: ComponentProps<'div'>) {
  const { scene } = useGlobalState()
  const [local, rest] = splitProps(props, ['ref', 'class'])
  return (
    <>
      <div
        ref={(el) => {
          scene.backgroundRef = el
          typeof local.ref === 'function' ? local.ref(el) : (local.ref = el)
        }}
        class={cn('absolute inset-0 z-0 size-[inherit] bg-background', local.class)}
        {...rest}
      />
      <BackdropLayers />
    </>
  )
}

Background.Bare = BareBackground

function BackdropLayers() {
  const scene = useSceneContext()
  // Slots outlive their registration component when Debug switches marker styles.
  const popovers = () => scene !== 'application' || sceneSettings().markerStyle === 'classic'
  return (
    <>
      {popovers() && <PopoverLayer />}
      <DialogLayer />
      {popovers() && <SlotLayer type="popoverAnchor" />}
      <SlotLayer type="asset" />
    </>
  )
}

const EXIT_VOID_CLIP_PATH = createPolygonClipPath(14)

export function Players() {
  const { player, otherPlayersIds } = useGlobalState()
  return (
    <>
      <For each={otherPlayersIds()}>{(userId) => <Player.Other id={userId} />}</For>
      <div class="marker-exit-void" style={{ '--bottom-clip-path': EXIT_VOID_CLIP_PATH }} aria-hidden="true" />
      <div ref={player.setRenderedSlotRef}>
        <Player.Me />
      </div>
      <MarkersLayer />
    </>
  )
}
