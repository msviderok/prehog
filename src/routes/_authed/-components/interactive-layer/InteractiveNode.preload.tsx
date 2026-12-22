import { preloadAsset } from '@/lib/utils'
import { type Asset, type Assets } from '@/routeAssets.gen'
import { createEffect, on } from 'solid-js'
import { useWarmScene } from '../useWarmScenes'
import { useInteractiveNode } from './context'

export function Route(props: { route: CurrentScene }) {
  const warm = useWarmScene()
  const { node } = useInteractiveNode<'popover'>()

  createEffect(
    on(
      () => node.collided(),
      (isOpen) => isOpen && void warm(props.route).loaded.catch(() => {}),
    ),
  )

  return null
}

export function Asset<K extends keyof Assets, A extends keyof Assets[K]>(props: Asset<K, A>) {
  const { node } = useInteractiveNode<'popover'>()

  createEffect(
    on(
      () => node.collided(),
      (isOpen) => isOpen && preloadAsset(props),
    ),
  )

  return null
}
