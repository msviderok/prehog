import './browser.css'
import { batch, createMemo, createSignal, onCleanup, onMount, Show, type JSX } from 'solid-js'
import type { ActionTooltipController } from './ActionTooltip'
import { BookmarksBar } from './BookmarksBar'
import { BrowserActionsContext, type TermAnchor } from './HogLink'
import { NativeTooltip, NATIVE_TOOLTIP_DELAY_MS, type TooltipPosition } from './NativeTooltip'
import { PageFrame } from './pages/PageFrame'
import { homeRef, titleOf } from './sites'
import * as history from './state'
import { StatusBar } from './StatusBar'
import { useBrowserSession } from './store'
import { TabStrip, type BrowserStage } from './TabStrip'
import { Toolbar } from './Toolbar'
import type { BrowserSite, PageRef } from './types'

/** What the phone's own Back button does in here. Both return whether there was something to do. */
export interface BrowserControls {
  dismiss: () => boolean
  back: () => boolean
}

interface HogBrowserProps {
  actionTooltip: ActionTooltipController
  stageId: string
  sites: BrowserSite[]
  stage: BrowserStage
  stageAssetStyle?: JSX.CSSProperties
  compact: boolean
  edge: boolean
  onCloseRequest: () => void
  onEdgeToggle: () => void
  escapeLatch: (consumeEscape: () => boolean) => void
  /** On the big screen of a phone. The buttons go to `rail`, at the edge of that screen, and Back is the phone's. */
  onPhone?: { rail: () => HTMLElement | undefined; register: (controls: BrowserControls) => void }
}

export function HogBrowser(props: HogBrowserProps) {
  const session = useBrowserSession(props.stageId, props.sites)
  const tab = () => history.activeTab(session.state())
  const entry = () => history.currentEntry(session.state())
  const page = createMemo(() => entry().ref)
  const [status, setStatus] = createSignal('')
  const [tooltip, setTooltip] = createSignal<TooltipPosition>()
  const [openTerm, setOpenTerm] = createSignal<TermAnchor>()
  const [tabMenu, setTabMenu] = createSignal(false)
  const [settingsMenu, setSettingsMenu] = createSignal(false)
  const [entering, setEntering] = createSignal<Record<string, 'foreground' | 'background'>>({})

  let win!: HTMLDivElement
  let viewport!: HTMLDivElement
  let scroller!: HTMLDivElement
  let loadbar!: HTMLDivElement
  let focusOmnibox: (() => void) | undefined
  let dismissOmnibox: (() => boolean) | undefined
  let tooltipTimer: ReturnType<typeof setTimeout> | undefined
  let termTimer: ReturnType<typeof setTimeout> | undefined
  let escapedAt = -Infinity

  const saveCurrentScroll = () => {
    if (scroller) session.update(history.saveScroll(session.state(), scroller.scrollTop))
  }
  const restoreScroll = () => {
    queueMicrotask(() => {
      if (scroller?.isConnected) scroller.scrollTop = entry().scrollTop
    })
  }
  const playLoad = () => {
    props.actionTooltip.dismissAll()
    loadbar.classList.remove('hb-go')
    void loadbar.offsetWidth
    loadbar.classList.add('hb-go')
  }
  const hideTooltip = () => {
    clearTimeout(tooltipTimer)
    setTooltip(undefined)
    props.actionTooltip.release(hideTooltip)
  }
  const cancelTermTimer = () => clearTimeout(termTimer)
  const hideTerm = (delay = 0) => {
    cancelTermTimer()
    if (delay) termTimer = setTimeout(() => setOpenTerm(undefined), delay)
    else setOpenTerm(undefined)
  }
  const showTerm = (term: TermAnchor, delay = 0) => {
    cancelTermTimer()
    hideTooltip()
    if (delay) termTimer = setTimeout(() => setOpenTerm(term), delay)
    else setOpenTerm(term)
  }
  const armTooltip = (text: string, event: PointerEvent) => {
    if (tooltip() || event.pointerType === 'touch') return
    clearTimeout(tooltipTimer)
    const { clientX, clientY } = event
    tooltipTimer = setTimeout(() => {
      const rect = viewport.getBoundingClientRect()
      const scale = rect.width / viewport.offsetWidth
      if (scale <= 0) return
      props.actionTooltip.claim(hideTooltip)
      setTooltip({
        text,
        x: (clientX - rect.left) / scale,
        y: (clientY - rect.top) / scale + 20,
      })
    }, NATIVE_TOOLTIP_DELAY_MS)
  }

  function changePage(
    change: (state: ReturnType<typeof session.state>) => ReturnType<typeof session.state>,
    load: boolean,
  ) {
    batch(() => {
      saveCurrentScroll()
      session.update(change(session.state()))
      setStatus('')
      hideTooltip()
      props.actionTooltip.dismissAll()
      hideTerm()
    })
    restoreScroll()
    if (load) playLoad()
  }

  const navigate = (ref: PageRef) => changePage((state) => history.navigate(state, ref), true)
  const clearEnter = (id: string) =>
    setEntering((previous) => {
      const next = { ...previous }
      delete next[id]
      return next
    })
  function openTab(ref: PageRef, foreground: boolean) {
    if (session.state().tabs.length >= history.MAX_TABS) {
      const strip = win.querySelector<HTMLElement>('.hb-tabs')!
      strip.classList.remove('hb-shake')
      void strip.offsetWidth
      strip.classList.add('hb-shake')
      return false
    }
    batch(() => {
      if (foreground) saveCurrentScroll()
      const result = history.openTab(session.state(), ref, { foreground })
      if (win.querySelector<HTMLElement>('.hb-tabs')?.offsetWidth) {
        setEntering((previous) => ({
          ...previous,
          [result.opened!]: foreground ? 'foreground' : 'background',
        }))
      }
      session.update(result.state)
      if (foreground) setStatus('')
      hideTooltip()
      props.actionTooltip.dismissAll()
      hideTerm()
    })
    queueMicrotask(() =>
      win.querySelector('.hb-tab.hb-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }),
    )
    if (foreground) {
      playLoad()
      restoreScroll()
    }
    return true
  }
  const activate = (id: string) => {
    if (id !== tab().id) changePage((state) => history.activateTab(state, id), false)
  }
  const close = (id: string) => {
    clearEnter(id)
    props.actionTooltip.dismissAll()
    if (id === tab().id) changePage((state) => history.closeTab(state, id, homeRef(props.sites)), false)
    else session.update(history.closeTab(session.state(), id, homeRef(props.sites)))
  }
  const togglePin = (id: string) => {
    props.actionTooltip.dismissAll()
    session.update(history.togglePinTab(session.state(), id))
  }
  const reopenClosed = () => {
    setTabMenu(false)
    const result = history.reopenClosedTab(session.state())
    if (!result.reopened) return false
    changePage(() => result.state, true)
    return true
  }
  const add = () => {
    setTabMenu(false)
    if (openTab({ kind: 'new-tab' }, true)) focusOmnibox?.()
  }
  const toggleSidebar = () => {
    saveCurrentScroll()
    hideTerm()
    const enabled = session.toggleSidebar()
    restoreScroll()
    return enabled
  }

  const consumeEscape = () => {
    const recent = performance.now() - escapedAt <= 500
    escapedAt = -Infinity
    return recent
  }

  /** Closes what lies over the page. Returns whether there was anything. */
  function dismissTop() {
    const dismissedAction = props.actionTooltip.dismissAction()
    const term = openTerm()
    if (settingsMenu() || tabMenu()) {
      if (settingsMenu())
        props.actionTooltip.frame().querySelector<HTMLButtonElement>('button[data-tip="Settings"]')?.focus()
      setSettingsMenu(false)
      setTabMenu(false)
    } else if (term) {
      term.element.focus()
      hideTerm()
    } else if (!dismissOmnibox?.() && !dismissedAction) return false
    props.actionTooltip.hideTip()
    return true
  }

  props.onPhone?.register({
    dismiss: dismissTop,
    back() {
      if (tab().index === 0) return false
      changePage(history.goBack, true)
      return true
    },
  })

  onMount(() => {
    props.escapeLatch(consumeEscape)
    restoreScroll()
    const outsidePress = (event: PointerEvent) => {
      if (!(event.target instanceof Element)) return
      if (!event.target.closest('.hb-settings, [data-tip="Settings"]')) setSettingsMenu(false)
      if (!event.target.closest('.hb-tablist, .hb-tabpill')) setTabMenu(false)
      if (!event.target.closest('.hb-term, .hb-termpop')) hideTerm()
      hideTooltip()
    }
    const handleReopen = (event: KeyboardEvent) => {
      if (!win.isConnected || event.key.toLowerCase() !== 't' || !event.shiftKey) return
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select')))
        return
      if (reopenClosed()) event.preventDefault()
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !win.isConnected) return
      // The phone took it already.
      if (props.onPhone && event.defaultPrevented) return
      if (!dismissTop()) return
      escapedAt = performance.now()
      event.preventDefault()
    }
    document.addEventListener('pointerdown', outsidePress)
    window.addEventListener('keydown', handleEscape, true)
    window.addEventListener('keydown', handleReopen)
    onCleanup(() => {
      window.removeEventListener('keydown', handleReopen)
      document.removeEventListener('pointerdown', outsidePress)
      window.removeEventListener('keydown', handleEscape, true)
    })
  })
  onCleanup(() => {
    clearTimeout(tooltipTimer)
    cancelTermTimer()
    saveCurrentScroll()
  })

  function positionTerm(element: HTMLDivElement, term: TermAnchor) {
    queueMicrotask(() => {
      if (!element.isConnected) return
      const anchor = term.element.getClientRects()[0]
      const rect = viewport.getBoundingClientRect()
      const scale = rect.width / viewport.offsetWidth
      if (!anchor || !scale) return
      const left = (anchor.left - rect.left) / scale
      const below = (anchor.bottom - rect.top) / scale + 6
      const top =
        below + element.offsetHeight > viewport.clientHeight - 12
          ? (anchor.top - rect.top) / scale - 6 - element.offsetHeight
          : below
      element.style.left = `${Math.max(12, Math.min(left, viewport.clientWidth - element.offsetWidth - 12))}px`
      element.style.top = `${top}px`
      element.style.visibility = 'visible'
    })
  }

  return (
    <BrowserActionsContext.Provider
      value={{
        sites: props.sites,
        stageId: props.stageId,
        stageAsset: props.stage.asset,
        navigate,
        openTab,
        setStatus,
        armTooltip,
        hideTooltip,
        openTerm,
        showTerm,
        hideTerm,
        cancelTermTimer,
      }}
    >
      <div
        class="hb-win"
        classList={{ 'hb-dark': session.dark() }}
        data-surface={session.dark() ? 'hud' : 'paper'}
        ref={win}
        onClick={hideTooltip}
      >
        <TabStrip
          state={session.state()}
          entering={entering()}
          clearEnter={clearEnter}
          activate={activate}
          close={close}
          togglePin={togglePin}
          reopenClosed={reopenClosed}
          add={add}
          menu={tabMenu()}
          setMenu={setTabMenu}
          compact={props.compact}
          stage={props.stage}
          stageAssetStyle={props.stageAssetStyle}
          edge={props.edge}
          onCloseRequest={props.onCloseRequest}
          onEdgeToggle={() => {
            props.actionTooltip.dismissAll()
            props.onEdgeToggle()
          }}
          showTip={props.actionTooltip.showTip}
        />
        <Toolbar
          actionTooltip={props.actionTooltip}
          tab={tab()}
          page={page()}
          back={() => changePage(history.goBack, true)}
          forward={() => changePage(history.goForward, true)}
          reload={playLoad}
          rail={props.onPhone?.rail}
          menu={settingsMenu()}
          setMenu={setSettingsMenu}
          sidebar={session.sidebar()}
          toggleSidebar={toggleSidebar}
          dark={session.dark()}
          toggleDark={session.toggleDark}
          registerOmnibox={(focus, dismiss) => {
            focusOmnibox = focus
            dismissOmnibox = dismiss
          }}
        />
        <BookmarksBar />
        <div class="hb-seam">
          <div class="hb-loadbar" ref={loadbar} />
        </div>
        <div class="hb-viewport" ref={viewport}>
          <div
            class="hb-scroller"
            {...(props.onPhone && { 'data-scroller': 'page', 'data-key': 'page', tabindex: 0, role: 'region' })}
            aria-label={props.onPhone && titleOf(page(), props.sites)}
            ref={scroller}
            onScroll={() => {
              hideTooltip()
              hideTerm()
            }}
            onWheel={hideTooltip}
          >
            <PageFrame page={page()} sidebar={session.sidebar()} />
          </div>
          <StatusBar text={status()} />
          <Show when={tooltip()} keyed>
            {(value) => <NativeTooltip tooltip={value} viewport={viewport} />}
          </Show>
          <Show when={openTerm()} keyed>
            {(term) => (
              <div
                class="hb-termpop"
                id={`hb-termpop-${props.stageId}`}
                role="tooltip"
                style={{ visibility: 'hidden' }}
                ref={(element) => positionTerm(element, term)}
                onPointerEnter={cancelTermTimer}
                onPointerLeave={() => hideTerm(120)}
              >
                {term.definition}
              </div>
            )}
          </Show>
        </div>
      </div>
    </BrowserActionsContext.Provider>
  )
}
