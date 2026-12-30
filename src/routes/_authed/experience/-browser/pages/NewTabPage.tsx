import { For } from 'solid-js'
import { Favicon } from '../Favicon'
import { HogLink, useBrowserActions } from '../HogLink'
import type { PageRef } from '../types'

export function SpeedDial() {
  const browser = useBrowserActions()
  return (
    <div class="hb-dial">
      <For each={browser.sites}>
        {(site) => {
          const ref: PageRef = { kind: 'home', siteId: site.id }
          return (
            <HogLink to={ref}>
              <Favicon {...{ ref }} size="hb-lg" />
              <span>{site.name}</span>
              <small>{site.domain}</small>
            </HogLink>
          )
        }}
      </For>
    </div>
  )
}

export function NewTabPage() {
  const { stageAsset } = useBrowserActions()
  return (
    <div class="hb-center">
      <div>
        <img class="hb-bigimg" src={stageAsset} alt="" />
        <h1>Where to next?</h1>
        <p>Pick a site, or type in the address bar to find a post.</p>
        <SpeedDial />
      </div>
    </div>
  )
}
