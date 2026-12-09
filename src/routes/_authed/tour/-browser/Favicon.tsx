import { Show } from 'solid-js'
import { useBrowserActions } from './HogLink'
import { FAVICON_BG } from './sites'
import type { PageRef } from './types'

export function Favicon(props: { ref: PageRef; size?: 'hb-md' | 'hb-lg' }) {
  const browser = useBrowserActions()
  const siteIndex = () => {
    const ref = props.ref
    return 'siteId' in ref ? browser.sites.findIndex((site) => site.id === ref.siteId) : -1
  }
  const size = () => (props.size ? ` ${props.size}` : '')
  return (
    <Show
      when={siteIndex() >= 0}
      fallback={
        <span class={`hb-fav hb-img${size()}`}>
          <img src={browser.stageAsset} alt="" />
        </span>
      }
    >
      <span class={`hb-fav${size()}`} style={{ background: `var(${FAVICON_BG[siteIndex() % 4]})` }} aria-hidden="true">
        {browser.sites[siteIndex()]?.name[0]}
      </span>
    </Show>
  )
}
