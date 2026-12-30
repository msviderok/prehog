import { For, Show } from 'solid-js'
import { HogLink } from '../HogLink'
import { HogTerm } from '../HogTerm'
import { Icon } from '../Icon'
import { MediaFigure } from '../Media'
import type { BrowserPost, BrowserSite, LiveLink } from '../types'
import { Chips, postRef } from './HomePage'

function Metrics(props: { items: BrowserPost['metrics'] }) {
  return (
    <Show when={props.items.length > 0}>
      <dl class="hb-metrics">
        <For each={props.items}>
          {(item) => (
            <div>
              <dd>{item.value}</dd>
              <dt>{item.label}</dt>
            </div>
          )}
        </For>
      </dl>
    </Show>
  )
}

function Live(props: { link: LiveLink }) {
  const link = props.link
  switch (link.kind) {
    case 'external':
      return (
        <a class="hb-visit" href={link.href} target="_blank" rel="noreferrer">
          Visit {link.hostname} <Icon name="ext" />
        </a>
      )
    case 'todo':
      return import.meta.env.DEV && <span class="hb-visit hb-todo">Live link TODO</span>
    case 'was-live':
      return <span class="hb-meta">Was live at {link.display}</span>
    case 'badge':
      return (
        <span class="hb-chip hb-solid">
          {link.definition ? <HogTerm text={link.label} definition={link.definition} /> : link.label}
        </span>
      )
    case 'none':
      return null
  }
}

export function ArticlePage(props: { site: BrowserSite; post: BrowserPost }) {
  const post = props.post
  const index = props.site.posts.indexOf(post)
  const previous = props.site.posts[index - 1]
  const next = props.site.posts[index + 1]
  const hasLive = post.live.kind !== 'none' && (post.live.kind !== 'todo' || import.meta.env.DEV)
  return (
    <article class="hb-margin">
      <div>
        <header class="hb-ahead">
          <div class="hb-kicker">
            <HogLink to={{ kind: 'home', siteId: props.site.id }}>{props.site.name}</HogLink>
            <span>{post.period}</span>
          </div>
          <h1 class="hb-atitle">{post.title}</h1>
          <div class="hb-meta">
            <Show when={post.minutes !== null}>
              <span>{post.minutes} min read</span>
            </Show>
          </div>
        </header>
        <div class="hb-inline-notes">
          <Chips items={post.stack} />
          <Metrics items={post.metrics} />
        </div>
        <Show when={post.heroMedia}>{(media) => <MediaFigure slot={media()} hero />}</Show>
        <div class="hb-prose">{post.body()}</div>
        <footer class="hb-afoot">
          <div class="hb-inline-notes" style="margin:0">
            <Live link={post.live} />
          </div>
          <nav class="hb-pager" aria-label="More posts">
            {previous && (
              <HogLink to={postRef(previous)} class="hb-prev">
                <small>Previous post</small>
                <b>{previous.title}</b>
              </HogLink>
            )}
            {next && (
              <HogLink to={postRef(next)} class="hb-next">
                <small>Next post</small>
                <b>{next.title}</b>
              </HogLink>
            )}
          </nav>
        </footer>
      </div>
      <aside aria-label="Post details">
        <div>
          <h4>When</h4>
          <div>{post.period}</div>
        </div>
        <Show when={post.stack.length > 0}>
          <div>
            <h4>Built with</h4>
            <Chips items={post.stack} />
          </div>
        </Show>
        <Show when={post.metrics.length > 0}>
          <div>
            <h4>Numbers</h4>
            <Metrics items={post.metrics} />
          </div>
        </Show>
        <Show when={hasLive}>
          <div>
            <Live link={post.live} />
          </div>
        </Show>
      </aside>
    </article>
  )
}
