import type { JSX } from 'solid-js'

export interface MediaSlot {
  id: string
  kind: 'image' | 'gif' | 'video'
  aspect: `${number}:${number}`
  src: string | null
  caption: string
  todo: string
}

export type LiveLink =
  | { kind: 'external'; href: string; hostname: string }
  | { kind: 'todo' }
  | { kind: 'was-live'; display: string }
  | { kind: 'badge'; label: string; definition: string }
  | { kind: 'none' }

export interface BrowserPost {
  siteId: string
  slug: string
  title: string
  period: string
  minutes: number | null
  excerpt: string
  stack: string[]
  metrics: { value: string; label: string }[]
  heroMedia: MediaSlot | null
  live: LiveLink
  /** Renders the article body without the hero media token. */
  body: () => JSX.Element
}

export interface BrowserSite {
  id: string
  name: string
  domain: string
  role: string
  period: string
  subtitle: string
  intro: () => JSX.Element
  introMedia: MediaSlot[]
  posts: BrowserPost[]
  closingNote?: string
  sabbaticalNote?: string
}

export type PageRef =
  | { kind: 'home'; siteId: string }
  | { kind: 'post'; siteId: string; slug: string }
  | { kind: 'new-tab' }
  | { kind: 'not-found'; url: string }

export interface HistoryEntry {
  ref: PageRef
  scrollTop: number
}

export interface BrowserTab {
  pinned?: boolean
  id: string
  entries: HistoryEntry[]
  index: number
}

export interface ClosedTab {
  tab: BrowserTab
  originalIndex: number
}

export interface BrowserState {
  closedTabs: ClosedTab[]
  tabs: BrowserTab[]
  activeId: string
  nextId: number
}
