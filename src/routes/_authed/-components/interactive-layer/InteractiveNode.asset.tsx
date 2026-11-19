import type { Assets } from '@/routeAssets.gen'
import { Asset as AssetOriginal, type AssetProps } from '../Asset'
import { useGlobalState } from '../GlobalStateContext'
import { useSceneContext } from '../Scene.context'
import { useInteractiveNode } from './context'
import { Portal } from 'solid-js/web'
import { createMemo, splitProps } from 'solid-js'

export function Asset<K extends keyof Assets, A extends keyof Assets[K]>(props: AssetProps<K, A>) {
  const { id } = useInteractiveNode()
  const { gameState } = useGlobalState()
  const sceneName = useSceneContext()
  const [local, rest] = splitProps(props, ['ref'])
  gameState.scene(sceneName).nodes.registerSlot(id, 'asset', () => {
    let localHost!: HTMLDivElement
    const target = createMemo(() => gameState.scene(sceneName).nodes.slots[id]?.asset?.containerRef())
    return (
      <>
        <div ref={localHost} />
        <Portal mount={target() ?? localHost}>
          <AssetOriginal
            ref={(el) => {
              typeof local.ref === 'function' ? local.ref(el) : (local.ref = el)
              gameState.scene(sceneName).nodes.slots[id]!.asset!.setRef(el)
            }}
            {...rest}
          />
        </Portal>
      </>
    )
  })
  return null
}
