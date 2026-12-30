import { assets } from '@/routeAssets.gen'
import '@/routes/_authed/experience/-browser/browser.css'
import { BrowserActionsContext, type TermAnchor } from '@/routes/_authed/experience/-browser/HogLink'
import { PageFrame } from '@/routes/_authed/experience/-browser/pages/PageFrame'
import { titleOf, urlOf } from '@/routes/_authed/experience/-browser/sites'
import * as history from '@/routes/_authed/experience/-browser/state'
import { useBrowserSession } from '@/routes/_authed/experience/-browser/store'
import type { BrowserState } from '@/routes/_authed/experience/-browser/types'
import {
  EXPERIENCE_STAGES,
  type ExperienceStageConfig,
  type ExperienceStageId,
} from '@/routes/_authed/experience/-experienceStages'
import { LockIcon, QrCodeIcon } from 'lucide-solid'
import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show } from 'solid-js'
import { Note, TitleBar } from './parts'
import { phone } from './phone'
import { scanned } from './scanned'

const stageOf = (id: ExperienceStageId) => EXPERIENCE_STAGES.find((stage) => stage.id === id)
const pictureOf = (stage: ExperienceStageConfig) => assets['/_authed/experience/'][stage.asset.name].src

/** The sites behind the codes. The same pages as on a big screen, and it stays on the same one. */
export default function Browser(props: { stage?: ExperienceStageId }) {
  return (
    <Show when={props.stage && stageOf(props.stage)} fallback={<ScannedCodes />}>
      {(stage) => <Site stage={stage()} />}
    </Show>
  )
}

function ScannedCodes() {
  const stages = () => scanned.all().flatMap((id) => stageOf(id) ?? [])
  return (
    <Show
      when={stages().length}
      fallback={
        <Note
          picture={<QrCodeIcon aria-hidden="true" />}
          title="Nothing scanned yet"
          text="Every past job in Experience has a code on its sign. Walk up to one and scan it."
        />
      }
    >
      <TitleBar title="Scanned codes" />
      <div class="list" data-scroller>
        <For each={stages()}>
          {(stage) => (
            <button
              type="button"
              class="row"
              data-key={stage.id}
              onClick={() => phone.go({ app: 'browser', stage: stage.id })}
            >
              <span class="pic">
                <img alt="" src={pictureOf(stage)} />
              </span>
              <span class="name">{stage.title}</span>
              <span class="preview">
                {stage
                  .sites()
                  .map(({ domain }) => domain)
                  .join(', ')}
              </span>
            </button>
          )}
        </For>
      </div>
    </Show>
  )
}

function Site(props: { stage: ExperienceStageConfig }) {
  const stage = props.stage
  const sites = stage.sites()
  const session = useBrowserSession(stage.id, sites)
  const entry = () => history.currentEntry(session.state())
  const page = createMemo(() => entry().ref)
  const [term, setTerm] = createSignal<TermAnchor>()
  let scroller!: HTMLDivElement
  let termTimer: ReturnType<typeof setTimeout> | undefined

  const saveScroll = () => session.update(history.saveScroll(session.state(), scroller.scrollTop))
  const cancelTermTimer = () => clearTimeout(termTimer)
  const later = (next: TermAnchor | undefined, delay: number) => {
    cancelTermTimer()
    if (delay) termTimer = setTimeout(() => setTerm(next), delay)
    else setTerm(next)
  }

  function turn(change: (state: BrowserState) => BrowserState) {
    saveScroll()
    later(undefined, 0)
    session.update(change(session.state()))
  }
  const navigate = (ref: ReturnType<typeof page>) => turn((state) => history.navigate(state, ref))

  onMount(() => {
    scroller.scrollTop = entry().scrollTop
    onCleanup(
      phone.onBack(() => {
        if (term()) return (later(undefined, 0), true)
        if (history.activeTab(session.state()).index === 0) return false
        turn(history.goBack)
        return true
      }),
    )
  })
  onCleanup(() => {
    cancelTermTimer()
    saveScroll()
  })
  createEffect(
    on(
      page,
      () =>
        queueMicrotask(() => {
          scroller.scrollTop = entry().scrollTop
          // The link they followed is gone.
          if (!document.activeElement?.closest('.chin, .sites')) scroller.focus({ preventScroll: true })
        }),
      { defer: true },
    ),
  )

  const address = () => {
    const [domain, ...path] = urlOf(page(), sites).split('/')
    return { domain, path: path.join('/') }
  }

  return (
    <BrowserActionsContext.Provider
      value={{
        sites,
        stageId: stage.id,
        stageAsset: pictureOf(stage),
        navigate,
        // One page at a time.
        openTab: (ref) => (navigate(ref), true),
        setStatus: () => {},
        armTooltip: () => {},
        hideTooltip: () => {},
        openTerm: term,
        showTerm: (next, delay = 0) => later(next, delay),
        hideTerm: (delay = 0) => later(undefined, delay),
        cancelTermTimer,
      }}
    >
      <div class="address">
        <p class="field">
          <LockIcon aria-hidden="true" />
          <span>
            {address().domain || titleOf(page(), sites)}
            <Show when={address().path}>
              <i>/{address().path}</i>
            </Show>
          </span>
        </p>
      </div>
      <Show when={sites.length > 1}>
        <div class="sites">
          <For each={sites}>
            {(site) => (
              <button
                type="button"
                data-key={`site-${site.id}`}
                aria-pressed={(() => {
                  const ref = page()
                  return 'siteId' in ref && ref.siteId === site.id
                })()}
                onClick={() => navigate({ kind: 'home', siteId: site.id })}
              >
                {site.name}
              </button>
            )}
          </For>
        </div>
      </Show>
      <div class="hb-win" classList={{ 'hb-dark': session.dark() }} data-surface={session.dark() ? 'hud' : 'paper'}>
        <div
          ref={scroller}
          class="page"
          tabindex="0"
          role="region"
          data-scroller="page"
          data-key="page"
          aria-label={titleOf(page(), sites)}
        >
          <PageFrame page={page()} sidebar={false} />
        </div>
        <Show when={term()}>
          {(open) => (
            <div
              class="hb-termpop"
              id={`hb-termpop-${stage.id}`}
              role="tooltip"
              onPointerEnter={cancelTermTimer}
              onPointerLeave={() => later(undefined, 120)}
            >
              {open().definition}
            </div>
          )}
        </Show>
      </div>
    </BrowserActionsContext.Provider>
  )
}
