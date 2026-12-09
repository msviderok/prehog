import { Favicon } from '../Favicon'
import { HogLink } from '../HogLink'
import type { BrowserSite, PageRef } from '../types'

export function SiteMasthead(props: { site: BrowserSite }) {
  const ref = (): PageRef => ({ kind: 'home', siteId: props.site.id })
  return (
    <header class="hb-mast">
      <HogLink to={ref()} class="hb-brand">
        <Favicon {...{ ref: ref() }} size="hb-md" />
        {props.site.domain}
      </HogLink>
    </header>
  )
}
