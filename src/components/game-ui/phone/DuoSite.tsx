import { assets } from '@/routeAssets.gen'
import { ActionTooltip, createActionTooltip } from '@/routes/_authed/tour/-browser/ActionTooltip'
import { HogBrowser, type BrowserControls } from '@/routes/_authed/tour/-browser/HogBrowser'
import { TOUR_STAGES, type TourStageId } from '@/routes/_authed/tour/-tourStages'
import { batch, createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import { phone } from './phone'
import { Strip } from './Strip'

/** The big browser of the tour, on the big screen of the Doo-Oh. `active` is whether that is what they look at. */
export default function DuoSite(props: { stage: TourStageId; active: boolean; onReady: () => void }) {
  const stage = TOUR_STAGES.find(({ id }) => id === props.stage)!
  const [rail, setRail] = createSignal<HTMLElement>()
  let frame!: HTMLDivElement
  let controls!: BrowserControls
  const tooltip = createActionTooltip(`hb-ftip-duo-${stage.id}`, () => frame)

  /** Before the first page is the list of codes. Whoever came from a sign goes back to the street. */
  function leave() {
    if (phone.depth() > 2) return false
    batch(() => {
      phone.close()
      phone.drop('browser')
    })
    return true
  }
  createEffect(() => {
    if (props.active) onCleanup(phone.onBack(() => controls.dismiss() || controls.back() || leave()))
  })
  onMount(() => props.onReady())

  return (
    <div class="hb-frame site" ref={frame}>
      <HogBrowser
        actionTooltip={tooltip}
        stageId={stage.id}
        sites={stage.sites()}
        stage={{
          asset: assets['/_authed/tour/'][stage.asset.name].src,
          assetAlt: stage.asset.alt,
          title: stage.popover.title,
          chapterLabel: '',
          periodLabel: String(stage.period.label ?? stage.period.from),
        }}
        compact={false}
        edge={false}
        onCloseRequest={() => void (leave() || phone.back())}
        onEdgeToggle={() => {}}
        escapeLatch={() => {}}
        onPhone={{ rail, register: (next) => (controls = next) }}
      />
      <Strip rail={setRail} />
      <ActionTooltip controller={tooltip} />
    </div>
  )
}
