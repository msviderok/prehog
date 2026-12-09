import type { Component, JSX } from 'solid-js'
import draft from '../-stageOneContent.json'
import { HogTerm } from './HogTerm'
import { MediaFigure } from './Media'
import { excerpt, readingMinutes, SITE_DOMAINS, slugify } from './sites'
import type { BrowserSite, LiveLink, MediaSlot } from './types'

type TermComponent = Component<{ text: string; definition: string }>
type Project = (typeof draft)[number]['projects'][number]

function liveLink(project: Project): LiveLink {
  if (project.link === 'PLACEHOLDER_URL') return { kind: 'todo' }
  if (project.link) return { kind: 'external', href: project.link, hostname: new URL(project.link).hostname }
  if ('link_display_only' in project && project.link_display_only)
    return { kind: 'was-live', display: project.link_display_only }
  if (project.badge) return { kind: 'badge', label: project.badge.label, definition: project.badge.tooltip }
  return { kind: 'none' }
}

export function createStageOneSites(): BrowserSite[] {
  return draft.map((tab) => {
    const id = tab.tab.toLowerCase()
    return {
      id,
      domain: SITE_DOMAINS[id]!,
      name: tab.tab,
      role: tab.role,
      period: tab.period,
      subtitle: tab.subtitle,
      intro: () => <p>{tab.intro}</p>,
      introMedia: (tab.media ?? []) as MediaSlot[],
      posts: tab.projects.map((project) => {
        const media = project.media as MediaSlot[]
        return {
          siteId: id,
          slug: slugify(project.title),
          title: project.title,
          period: project.period,
          minutes: readingMinutes(project.content),
          excerpt: excerpt(project.content),
          stack: project.stack ?? [],
          metrics: project.metrics ?? [],
          heroMedia: media[0] ?? null,
          live: liveLink(project),
          body: () =>
            renderStory(project.content, media, project.pullQuote, new Set<string>(), HogTerm, {
              skipMediaId: media[0]?.id,
            }),
        }
      }),
    }
  })
}

function renderStory(
  content: string,
  media: MediaSlot[],
  pullQuote: string | undefined,
  seen: Set<string>,
  Term: TermComponent,
  { skipMediaId }: { skipMediaId?: string },
) {
  return content.split(/\n\n|(?=\{\{(?:MEDIA:[^}]+|PULLQUOTE)\}\})|(?<=\}\})/).map((block) => {
    const text = block.trim()
    if (!text) return null
    if (text === '{{PULLQUOTE}}') return <blockquote>{pullQuote}</blockquote>
    const mediaId = /^\{\{MEDIA:([^}]+)\}\}$/.exec(text)?.[1]
    if (mediaId) {
      if (mediaId === skipMediaId) return null
      const slot = media.find((item) => item.id === mediaId)
      return slot && <MediaFigure slot={slot} />
    }
    return <p>{renderTerms(text, seen, Term)}</p>
  })
}

function renderTerms(text: string, seen: Set<string>, Term: TermComponent): JSX.Element[] {
  return text.split(/(\[\[[^\]]+\]\])/).map((part) => {
    const token = /^\[\[(.+?)\|(.+)\]\]$/.exec(part)
    if (!token) return part
    const [, term = '', definition = ''] = token
    const key = term.toLowerCase().replace(/s$/, '')
    if (seen.has(key)) return term
    seen.add(key)
    return <Term text={term} definition={definition} />
  })
}
