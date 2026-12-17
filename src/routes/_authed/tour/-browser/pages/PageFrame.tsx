import { For, Show } from 'solid-js'
import { HogLink, useBrowserActions } from '../HogLink'
import type { BrowserPost, BrowserSite, PageRef } from '../types'
import { ArticlePage } from './ArticlePage'
import { HomePage, postRef } from './HomePage'
import { NewTabPage } from './NewTabPage'
import { NotFoundPage } from './NotFoundPage'
import { SiteMasthead } from './SiteMasthead'

function SitePage(props: { site: BrowserSite; post?: BrowserPost; sidebar: boolean }) {
  const site = props.site
  const body = () => (props.post ? <ArticlePage site={site} post={props.post} /> : <HomePage site={site} />)

  return (
    <div class="hb-page" classList={{ 'hb-sb': props.sidebar }}>
      <SiteMasthead site={site} />
      <Show when={props.sidebar} fallback={body()}>
        <div class="hb-navlayout">
          <nav class="hb-sidebar" aria-label="All posts">
            <For each={site.posts}>
              {(post) => (
                <HogLink to={postRef(post)} class={props.post?.slug === post.slug ? 'hb-on' : undefined}>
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
            return <NotFoundPage url={page.url} />
          default: {
            const site = sites.find((item) => item.id === page.siteId)
            const post = page.kind === 'post' ? site?.posts.find((item) => item.slug === page.slug) : undefined
            if (!site || (page.kind === 'post' && !post)) {
              return (
                <NotFoundPage
                  url={page.kind === 'post' ? `${site?.domain ?? page.siteId}/${page.slug}` : page.siteId}
                />
              )
            }
            return <SitePage site={site} post={post} sidebar={props.sidebar} />
          }
        }
      }}
    </Show>
  )
}
