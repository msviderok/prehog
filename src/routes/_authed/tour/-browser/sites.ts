import type { BrowserSite, PageRef } from './types'

export const SITE_DOMAINS: Record<string, string> = {
  yedynka: 'hoglet.dev',
  pettersonapps: 'full-stack-hog.com',
  'the-hatch': 'elm-hog.dev',
  superseed: 'hog-wild.io',
  'post-pettersonapps': 'hog-wild.io',
  'overlay-analytics': 'hog-on-a-mission.app',
  valora: 'whole-hog.dev',
  'base-ui-solid': 'open-sow-rce.org',
}

export const FAVICON_BG = [
  '--ph-hedgehog-body',
  '--ph-light-cornflower-blue',
  '--ph-soft-green',
  '--ph-mustard-yellow',
] as const

export function slugify(value: string) {
  return value
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export function plainText(value: string) {
  return value.replace(/\[\[(.+?)\|.+?\]\]/g, '$1').replace(/\{\{[^}]+\}\}/g, '')
}

function words(value: string) {
  return plainText(value).split(/\s+/).filter(Boolean)
}

export function readingMinutes(value: string) {
  return Math.max(1, Math.ceil(words(value).length / 220))
}

export function excerpt(value: string, count = 30) {
  const all = words(value)
  return all.slice(0, count).join(' ') + (all.length > count ? '…' : '')
}

export function urlOf(ref: PageRef, sites: BrowserSite[]): string {
  if (ref.kind === 'new-tab') return ''
  if (ref.kind === 'not-found') return typeof ref.url === 'string' ? ref.url : ''
  if (ref.kind !== 'home' && ref.kind !== 'post') return ''
  const site = sites.find((candidate) => candidate.id === ref.siteId)
  if (!site || (ref.kind === 'post' && !site.posts.some((post) => post.slug === ref.slug))) return ''
  return `${site.domain}/${ref.kind === 'post' ? ref.slug : ''}`
}

export function titleOf(ref: PageRef, sites: BrowserSite[]): string {
  if (ref.kind === 'new-tab') return 'New tab'
  if (ref.kind === 'not-found') return 'Page not found'
  const site = sites.find((candidate) => candidate.id === ref.siteId)
  return (
    (ref.kind === 'home' ? site?.name : site?.posts.find((post) => post.slug === ref.slug)?.title) ?? 'Unknown page'
  )
}

export function allRefs(sites: BrowserSite[]): PageRef[] {
  return sites.flatMap((site): PageRef[] => [
    { kind: 'home', siteId: site.id },
    ...site.posts.map((post): PageRef => ({ kind: 'post', siteId: site.id, slug: post.slug })),
  ])
}

function fuzzy(query: string, candidate: string) {
  let index = 0
  for (const char of candidate) {
    if (char === query[index]) index++
  }
  return index === query.length
}

export function suggestRefs(value: string, refs: PageRef[], sites: BrowserSite[]): PageRef[] {
  const query = value.trim().toLowerCase()
  const prefixes: PageRef[] = []
  const matches: PageRef[] = []
  for (const ref of refs) {
    const title = titleOf(ref, sites).toLowerCase()
    const address = urlOf(ref, sites).toLowerCase()
    if (query && title.startsWith(query)) prefixes.push(ref)
    else if (fuzzy(query, `${title} ${address}`)) matches.push(ref)
  }
  return [...prefixes, ...matches].slice(0, 8)
}

export function normalizeUrl(url: string) {
  return url
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/[?#].*$/s, '')
    .replace(/\/+$/, '')
}

export function parseUrl(url: string, sites: BrowserSite[]) {
  const normalized = normalizeUrl(url)
  return allRefs(sites).find((ref) => normalizeUrl(urlOf(ref, sites)) === normalized) ?? null
}

export function homeRef(sites: BrowserSite[]): PageRef {
  return { kind: 'home', siteId: sites[0]!.id }
}

export function refKey(ref: PageRef): string {
  switch (ref.kind) {
    case 'new-tab':
      return ref.kind
    case 'not-found':
      return `${ref.kind}:${ref.url}`
    case 'home':
      return `${ref.kind}:${ref.siteId}`
    case 'post':
      return `${ref.kind}:${ref.siteId}/${ref.slug}`
    default:
      return 'unknown'
  }
}
