import { Popover, PopoverContent, PopoverDescription, PopoverTrigger } from '@/components/ui/popover'
import { createSignal, Show, type JSX } from 'solid-js'
import draft from './-stageOneContent.json'
import type { TourStageTabItem } from './-tourStages'

export interface StageOneMediaSlot {
  id: string
  kind: string
  aspect: string
  src: string | null
  caption: string
  todo: string
}

export function createStageOneItems(): TourStageTabItem[] {
  const seenTerms = new Set<string>()

  return draft.map((tab) => ({
    value: tab.tab.toLowerCase(),
    trigger: tab.tab,
    role: tab.role,
    title: tab.subtitle,
    period: tab.period,
    description: (
      <>
        <p>{tab.intro}</p>
        {tab.media?.map((slot) => (
          <StoryMedia slot={slot} />
        ))}
      </>
    ),
    projects: tab.projects.map((project) => ({
      title: project.title,
      period: project.period,
      stack: project.stack,
      metrics: project.metrics,
      pullQuote: project.pullQuote,
      media: project.media,
      badge: project.badge && <StoryTerm text={project.badge.label} definition={project.badge.tooltip} />,
      link: project.link
        ? {
            href: project.link === 'PLACEHOLDER_URL' ? '#' : project.link,
            children: project.link === 'PLACEHOLDER_URL' ? project.title : new URL(project.link).hostname,
          }
        : undefined,
      linkDisplay: 'link_display_only' in project ? project.link_display_only : undefined,
      content: renderStory(project.content, project.media, project.pullQuote, seenTerms),
    })),
  }))
}

function StoryTerm(props: { text: string; definition: string }) {
  return (
    <Popover openOnHover>
      <PopoverTrigger class="cursor-help text-inherit underline decoration-dotted underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        {props.text}
      </PopoverTrigger>
      <PopoverContent surface="paper" class="max-w-[min(20rem,calc(100vw-2rem))] motion-reduce:transition-none">
        <PopoverDescription>{props.definition}</PopoverDescription>
      </PopoverContent>
    </Popover>
  )
}

function renderStory(content: string, media: StageOneMediaSlot[], pullQuote: string | undefined, seen: Set<string>) {
  return content.split(/\n\n|(?=\{\{(?:MEDIA:[^}]+|PULLQUOTE)\}\})|(?<=\}\})/).map((block) => {
    const text = block.trim()
    if (!text) return null
    if (text === '{{PULLQUOTE}}') {
      return (
        <blockquote class="border-l-2 border-border pl-4 font-display text-xl font-semibold">{pullQuote}</blockquote>
      )
    }
    const mediaId = /^\{\{MEDIA:([^}]+)\}\}$/.exec(text)?.[1]
    if (mediaId) {
      const slot = media.find((item) => item.id === mediaId)
      return slot && <StoryMedia slot={slot} />
    }
    return <p>{renderTerms(text, seen)}</p>
  })
}

function renderTerms(text: string, seen: Set<string>): JSX.Element[] {
  return text.split(/(\[\[[^\]]+\]\])/).map((part) => {
    const token = /^\[\[(.+?)\|(.+)\]\]$/.exec(part)
    if (!token) return part
    const [, term = '', definition = ''] = token
    const key = term.toLowerCase().replace(/s$/, '')
    if (seen.has(key)) return term
    seen.add(key)
    return <StoryTerm text={term} definition={definition} />
  })
}

function StoryMedia(props: { slot: StageOneMediaSlot }) {
  const [muted, setMuted] = createSignal(true)
  return (
    <figure class="my-5 min-w-0">
      <div
        class="relative grid w-full place-items-center overflow-hidden rounded-base bg-ph-light-beige/40"
        classList={{ 'border-2 border-dashed border-border/40': !props.slot.src }}
        style={{ 'aspect-ratio': props.slot.aspect.replace(':', ' / ') }}
      >
        <Show
          when={props.slot.src}
          fallback={
            <div class="grid max-h-full gap-2 overflow-auto p-2 text-center text-xs text-muted-foreground">
              <span class="mx-auto rounded-sm border border-border/35 px-2 py-0.5 text-xs font-semibold">
                TODO media
              </span>
              <span>{props.slot.todo}</span>
            </div>
          }
        >
          {(src) => (
            <Show
              when={props.slot.kind === 'video'}
              fallback={
                <img
                  src={src()}
                  alt={props.slot.caption}
                  loading="lazy"
                  class="absolute inset-0 size-full object-contain"
                />
              }
            >
              <video
                class="absolute inset-0 size-full object-contain"
                src={src()}
                autoplay
                loop
                muted={muted()}
                playsinline
                aria-label={props.slot.caption}
              />
              <button
                type="button"
                class="absolute right-2 bottom-2 rounded-sm border border-border bg-card px-2 py-1 text-xs"
                onClick={() => setMuted(!muted())}
              >
                {muted() ? 'Unmute' : 'Mute'}
              </button>
            </Show>
          )}
        </Show>
      </div>
      <figcaption class="mt-2 text-sm text-muted-foreground">{props.slot.caption}</figcaption>
    </figure>
  )
}
