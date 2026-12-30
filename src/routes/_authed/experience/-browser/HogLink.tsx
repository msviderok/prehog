import { createContext, useContext, type JSX } from 'solid-js'
import { titleOf, urlOf } from './sites'
import type { BrowserSite, PageRef } from './types'

export interface TermAnchor {
  element: HTMLButtonElement
  definition: string
}

export const BrowserActionsContext = createContext<{
  sites: BrowserSite[]
  stageId: string
  stageAsset: string
  navigate: (ref: PageRef) => void
  openTab: (ref: PageRef, foreground: boolean) => boolean
  setStatus: (text: string) => void
  armTooltip: (text: string, event: PointerEvent) => void
  hideTooltip: () => void
  openTerm: () => TermAnchor | undefined
  showTerm: (term: TermAnchor, delay?: number) => void
  hideTerm: (delay?: number) => void
  cancelTermTimer: () => void
}>()

export function useBrowserActions() {
  return useContext(BrowserActionsContext)!
}

export function HogLink(props: { to: PageRef; class?: string; children: JSX.Element }) {
  const browser = useBrowserActions()
  const url = () => urlOf(props.to, browser.sites)

  return (
    <a
      href={'#' + url()}
      class={props.class ? `hb-lnk ${props.class}` : 'hb-lnk'}
      data-hb-link=""
      onClick={(event) => {
        event.preventDefault()
        browser.hideTooltip()
        if (event.metaKey || event.ctrlKey) browser.openTab(props.to, event.shiftKey)
        else browser.navigate(props.to)
      }}
      onAuxClick={(event) => {
        if (event.button !== 1) return
        event.preventDefault()
        browser.openTab(props.to, false)
      }}
      onMouseDown={(event) => {
        if (event.button === 1) event.preventDefault()
      }}
      onPointerEnter={() => browser.setStatus(`https://${url()}`)}
      onPointerLeave={() => {
        browser.setStatus('')
        browser.hideTooltip()
      }}
      onPointerMove={(event) => browser.armTooltip(titleOf(props.to, browser.sites), event)}
    >
      {props.children}
    </a>
  )
}
