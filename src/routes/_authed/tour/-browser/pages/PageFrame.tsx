import { For, Show } from 'solid-js'
import { HogLink, useBrowserActions } from '../HogLink'
import { urlOf } from '../sites'
import type { PageRef } from '../types'
import { ArticlePage } from './ArticlePage'
import { HomePage, postRef } from './HomePage'
import { NewTabPage } from './NewTabPage'
import { NotFoundPage } from './NotFoundPage'
import { SiteMasthead } from './SiteMasthead'

function SitePage(props: { page: Extract<PageRef, { siteId: string }>; sidebar: boolean }) {
  const { sites } = useBrowserActions()
  const ref = props.page
  const site = sites.find((item) => item.id === ref.siteId)!
  const body = () =>
    ref.kind === 'home' ? (
      <HomePage site={site} />
    ) : (
      <ArticlePage site={site} post={site.posts.find((post) => post.slug === ref.slug)!} />
    )

  return (
    <div class="hb-page" classList={{ 'hb-sb': props.sidebar }}>
      <SiteMasthead site={site} />
      <Show when={props.sidebar} fallback={body()}>
        <div class="hb-navlayout">
          <nav class="hb-sidebar" aria-label="All posts">
            <For each={site.posts}>
              {(post) => (
                <HogLink to={postRef(post)} class={ref.kind === 'post' && ref.slug === post.slug ? 'hb-on' : undefined}>
                  {post.title}
                  <small>{post.period}</small>
                </HogLink>
              )}
            </For>
          </nav>
          <div class="hb-main">{body()}</div>
        </div>
      </Show>
    </div>
  )
}

export function PageFrame(props: { page: PageRef; sidebar: boolean }) {
  const { sites } = useBrowserActions()
  return (
    <Show when={props.page} keyed>
      {(page) => {
        switch (page.kind) {
          case 'new-tab':
            return <NewTabPage />
          case 'not-found':
            return <NotFoundPage url={urlOf(page, sites)} />
          case 'home':
          case 'post':
            return urlOf(page, sites) ? (
              <SitePage page={page} sidebar={props.sidebar} />
            ) : (
              <NotFoundPage url="Unknown page" />
            )
          default:
            return <NotFoundPage url="Unknown page" />
        }
      }}
    </Show>
  )
}
