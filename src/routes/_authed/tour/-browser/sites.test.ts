import { describe, expect, it } from 'vite-plus/test'
import draft from '../-stageOneContent.json'
import stageTwoDraft from '../-stageTwoContent.json'
import { allRefs, excerpt, parseUrl, readingMinutes, slugify, suggestRefs, titleOf, urlOf } from './sites'
import { createStageOneSites, createStageTwoSites } from './stageOneSites'

const sites = createStageOneSites()
const stageTwoSites = createStageTwoSites()

describe('Hog Browser sites', () => {
  it('uses the nine specified stage-one slugs', () => {
    expect(draft.flatMap((tab) => tab.projects.map((project) => slugify(project.title)))).toEqual([
      'ukrainer',
      'auto-dealer-cms-airport-stand-builder',
      'har-archive-360-panorama-tool',
      'news-push-notifications',
      'miss-world',
      'kerdowney-africa',
      'tuneview',
      'recruiting-hiring-platform',
      'turkish-aliexpress',
    ])
  })

  it('round-trips every stage-one home and post address', () => {
    for (const ref of allRefs(sites)) expect(parseUrl(urlOf(ref, sites), sites)).toEqual(ref)
  })

  it('ignores protocol, www, capitalization, and trailing slash', () => {
    expect(parseUrl('HTTPS://WWW.Hoglet.dev/Ukrainer/', sites)).toEqual({
      kind: 'post',
      siteId: 'yedynka',
      slug: 'ukrainer',
    })
  })

  it('returns null for an unknown address', () => {
    expect(parseUrl('hoglet.dev/nope', sites)).toBeNull()
  })

  it('ranks TuneView first for tune', () => {
    expect(suggestRefs('tune', allRefs(sites), sites)[0]).toEqual({
      kind: 'post',
      siteId: 'pettersonapps',
      slug: 'tuneview',
    })
  })

  it('adds an ellipsis only when the plain text is truncated', () => {
    const text = 'One [[term|definition]] {{MEDIA:first}} more'
    expect(excerpt(text, 2)).toBe('One term…')
    expect(excerpt(text, 3)).toBe('One term more')
  })

  it('counts 220 words per minute with a one-minute minimum', () => {
    expect(readingMinutes('{{PULLQUOTE}}')).toBe(1)
    expect(readingMinutes('word '.repeat(221))).toBe(2)
  })

  it('uses the three specified stage-two slugs and round-trips addresses', () => {
    expect(stageTwoDraft.flatMap((tab) => tab.projects.map((project) => slugify(project.title)))).toEqual([
      'crypto-exchange-front-end',
      'fintech8',
      'an-analytics-page-whose-name-i-forgot',
    ])
    for (const ref of allRefs(stageTwoSites)) {
      expect(parseUrl(urlOf(ref, stageTwoSites), stageTwoSites)).toEqual(ref)
    }
    expect(stageTwoSites[1]!.posts[1]!.live).toEqual({
      kind: 'was-live',
      display: 'definitely-had-charts.com',
    })
  })

  it('strips query strings and hash fragments when normalizing URLs', () => {
    expect(parseUrl('https://hoglet.dev/ukrainer?ref=nav#top', sites)).toEqual({
      kind: 'post',
      siteId: 'yedynka',
      slug: 'ukrainer',
    })
    expect(parseUrl('https://hoglet.dev/?utm=1#intro', sites)).toEqual({
      kind: 'home',
      siteId: 'yedynka',
    })
  })

  it('returns safe fallbacks from urlOf and titleOf for unknown siteId or slug', () => {
    expect(urlOf({ kind: 'home', siteId: 'missing' }, sites)).toBe('')
    expect(urlOf({ kind: 'post', siteId: 'missing', slug: 'ukrainer' }, sites)).toBe('')
    expect(urlOf({ kind: 'post', siteId: 'yedynka', slug: 'missing' }, sites)).toBe('')
    expect(titleOf({ kind: 'home', siteId: 'missing' }, sites)).toBe('Unknown page')
    expect(titleOf({ kind: 'post', siteId: 'missing', slug: 'ukrainer' }, sites)).toBe('Unknown page')
    expect(titleOf({ kind: 'post', siteId: 'yedynka', slug: 'missing' }, sites)).toBe('Unknown page')
  })
})
