import { assets } from '@/routeAssets.gen'
import { ActionTooltip, createActionTooltip } from '@/routes/_authed/experience/-browser/ActionTooltip'
import { HogBrowser, type BrowserControls } from '@/routes/_authed/experience/-browser/HogBrowser'
import { EXPERIENCE_STAGES, type ExperienceStageId } from '@/routes/_authed/experience/-experienceStages'
import { batch, createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js'
import { phone } from './phone'
import { Strip } from './Strip'

/**
 * The big browser on the big screen of a phone. `active` is whether that is what they look at. The Doo-Oh has all of
 * its buttons in a `strip` on that screen, the others keep theirs in the chin.
 */
export default function StageSite(props: {
  stage: ExperienceStageId
  active: boolean
  strip?: boolean
  onReady: () => void
}) {
  const stage = EXPERIENCE_STAGES.find(({ id }) => id === props.stage)!
  const [rail, setRail] = createSignal<HTMLElement>()
  let frame!: HTMLDivElement
  let controls!: BrowserControls
  const tooltip = createActionTooltip(`hb-ftip-${stage.id}`, () => frame)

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
        stageAsset={assets['/_authed/experience/'][stage.asset.name].src}
        register={(next) => (controls = next)}
        rail={props.strip ? rail : undefined}
      />
      <Show when={props.strip}>
        <Strip rail={setRail} />
      </Show>
      <ActionTooltip controller={tooltip} />
    </div>
  )
}
