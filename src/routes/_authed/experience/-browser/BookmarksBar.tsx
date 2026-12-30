import { For } from 'solid-js'
import { Favicon } from './Favicon'
import { HogLink, useBrowserActions } from './HogLink'
import type { PageRef } from './types'

export function BookmarksBar() {
  const browser = useBrowserActions()
  return (
    <nav class="hb-bookmarks" aria-label="Bookmarks">
      <For each={browser.sites}>
        {(site) => {
          const ref: PageRef = { kind: 'home', siteId: site.id }
          return (
            <HogLink to={ref} class="hb-bm">
              <Favicon {...{ ref }} />
              {site.name}
            </HogLink>
          )
        }}
      </For>
    </nav>
  )
}
