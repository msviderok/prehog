import { For, Show } from 'solid-js'
import { HogLink } from '../HogLink'
import { hasThumb, MediaFigure, MediaThumb } from '../Media'
import type { BrowserPost, BrowserSite, PageRef } from '../types'

export function postRef(post: BrowserPost): PageRef {
  return { kind: 'post', siteId: post.siteId, slug: post.slug }
}

export function Chips(props: { items: string[] }) {
  return (
    <Show when={props.items.length > 0}>
      <div class="hb-chips">
        <For each={props.items}>{(item) => <span class="hb-chip">{item}</span>}</For>
      </div>
    </Show>
  )
}

function PostCard(props: { post: BrowserPost; featured?: boolean }) {
  const cardClass = () => {
    if (!props.featured) return 'hb-card'
    return hasThumb(props.post.heroMedia) ? 'hb-feature' : 'hb-feature hb-nothumb'
  }
  return (
    <HogLink to={postRef(props.post)} class={cardClass()}>
      <MediaThumb slot={props.post.heroMedia} aspect={props.featured ? '16 / 10' : '16 / 9'} />
      <div class="hb-body">
        <div class="hb-meta">
          <span>{props.post.period}</span>
          <Show when={props.post.minutes !== null}>
            <span>{props.post.minutes} min read</span>
          </Show>
        </div>
        <h3>{props.post.title}</h3>
        <Show when={props.post.excerpt}>
          <p>{props.post.excerpt}</p>
        </Show>
        <Show when={props.featured}>
          <Chips items={props.post.stack.slice(0, 4)} />
        </Show>
      </div>
    </HogLink>
  )
}

export function HomePage(props: { site: BrowserSite }) {
  return (
    <div class="hb-wide">
      <section class="hb-hero">
        <h1>
          {props.site.role} at {props.site.name}
        </h1>
        <p class="hb-sub">{props.site.subtitle}</p>
        <div class="hb-meta">
          <span class="hb-chip hb-solid">{props.site.period}</span>
          <span>
            {props.site.posts.length} {props.site.posts.length === 1 ? 'post' : 'posts'}
          </span>
        </div>
      </section>
      <div class="hb-prose" style="margin-top:24px">
        {props.site.intro()}
      </div>
      <For each={props.site.introMedia}>{(slot) => <MediaFigure slot={slot} />}</For>
      <h2 class="hb-h2">Posts</h2>
      <PostCard post={props.site.posts[0]!} featured />
      <div class="hb-grid">
        <For each={props.site.posts.slice(1)}>{(post) => <PostCard post={post} />}</For>
      </div>
      <Show when={props.site.closingNote}>
        <p class="hb-meta" style="margin-top:24px">
          {props.site.closingNote}
        </p>
      </Show>
      <Show when={props.site.sabbaticalNote}>
        <div class="hb-prose" style="margin-top:16px">
          <blockquote>{props.site.sabbaticalNote}</blockquote>
        </div>
      </Show>
    </div>
  )
}
