import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { DialogTitle } from '@/components/ui/dialog'
import { assets } from '@/routeAssets.gen'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { createSignal, onCleanup, onMount, Show } from 'solid-js'
import { ActionTooltip, createActionTooltip } from './-browser/ActionTooltip'
import { HogBrowser } from './-browser/HogBrowser'
import type { BrowserSite } from './-browser/types'
import type { TourStageAssetName } from './-tourStages'
import {
  closeStageWithTransition,
  isStageDialogAssetTransitioning,
  TOUR_STAGE_ASSET_TRANSITION_NAME,
} from './-viewTransition'

interface StageDialogProps {
  stageId: string
  chapterLabel: string
  periodLabel: string
  title: string
  asset: TourStageAssetName
  assetAlt: string
  onClose?: () => void
  sites: () => BrowserSite[]
}

export function StageDialog(props: StageDialogProps) {
  const { interaction } = useGlobalState()
  const handleClose = () => {
    closeStageWithTransition(props.stageId, () => {
      props.onClose?.()
      interaction.finish()
    })
  }

  return (
    <InteractiveNode.Dialog variant="scenery-fullscreen">
      <StageContents {...props} close={handleClose} />
    </InteractiveNode.Dialog>
  )
}

function StageContents(props: StageDialogProps & { close: () => void }) {
  const [edge, setEdge] = createSignal(false)
  const [sceneWidth, setSceneWidth] = createSignal(Infinity)
  const compact = () => edge() || sceneWidth() < 640
  const assetSrc = () => assets['/_authed/tour/'][props.asset].src
  const assetStyle = () =>
    isStageDialogAssetTransitioning(props.stageId)
      ? { 'view-transition-name': TOUR_STAGE_ASSET_TRANSITION_NAME }
      : undefined
  let scene!: HTMLDivElement
  let frame!: HTMLDivElement
  const actionTooltip = createActionTooltip(`hb-ftip-${props.stageId}`, () => frame)
  let consumeEscape: (() => boolean) | undefined
  const onEsc = () => {
    if (!consumeEscape?.()) props.close()
  }
  onMount(() => {
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSceneWidth(entry.contentRect.width)
    })
    setSceneWidth(scene.clientWidth)
    observer.observe(scene)
    onCleanup(() => observer.disconnect())
  })

  return (
    <>
      <DialogTitle class="sr-only">{props.title}</DialogTitle>
      <div class="hb-scene" ref={scene}>
        <div class="hb-frame hb-f1" ref={frame} classList={{ 'hb-compact': compact(), 'hb-edge': edge() }}>
          <KeycapButton.Keycap class="sr-only" hidden tabindex={-1} size="sm" hotkey="Escape" onPress={onEsc} />
          <HogBrowser
            actionTooltip={actionTooltip}
            stageId={props.stageId}
            sites={props.sites()}
            stage={{
              asset: assetSrc(),
              assetAlt: props.assetAlt,
              title: props.title,
              chapterLabel: props.chapterLabel,
              periodLabel: props.periodLabel,
            }}
            stageAssetStyle={assetStyle()}
            compact={compact()}
            edge={edge()}
            onCloseRequest={props.close}
            onEdgeToggle={() => setEdge(!edge())}
            escapeLatch={(consume) => {
              consumeEscape = consume
            }}
          />
          <Show when={!compact()}>
            <div class="hb-bezel hb-deco">
              <span class="hb-led" aria-hidden="true" />
              <div class="hb-stage-asset" style={assetStyle()}>
                <img src={assetSrc()} alt={props.assetAlt} />
              </div>
              <div class="hb-stagelbl">
                <b>{props.title}</b>
                <span>{props.periodLabel}</span>
              </div>
            </div>
          </Show>
          <ActionTooltip controller={actionTooltip} />
        </div>
      </div>
    </>
  )
}
