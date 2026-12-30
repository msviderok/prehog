import type { Assets } from '@/routeAssets.gen'
import type { JSX } from 'solid-js'
import { SITE_DOMAINS, slugify } from './-browser/sites'
import { createStageOneSites, createStageTwoSites } from './-browser/stageOneSites'
import type { BrowserSite, LiveLink } from './-browser/types'

export type ExperienceStageId = 'stage1' | 'stage2' | 'stage3' | 'stage4'

export type ExperienceStageAssetName = Extract<
  keyof Assets['/_authed/experience/'],
  'stage1.png' | 'stage2.png' | 'stage3.png' | 'stage4.png'
>

export interface ExperienceStageConfig {
  id: ExperienceStageId
  asset: {
    name: ExperienceStageAssetName
    alt: string
  }
  title: string
  /** One line, for whoever walks up to it. */
  hook: string
  /** `label` is how it reads. Without one it is just `from`. */
  period: { from: number; label?: string }
  sites: () => BrowserSite[]
}

function draftingSites(
  stagePeriod: ExperienceStageConfig['period'],
  sites: (Pick<BrowserSite, 'id' | 'name' | 'role' | 'subtitle' | 'intro'> & {
    projects: { title: string; href?: string; badge?: string; body: () => JSX.Element }[]
  })[],
): BrowserSite[] {
  const period = stagePeriod.label ?? String(stagePeriod.from)
  return sites.map(({ projects, ...site }) => ({
    ...site,
    period,
    domain: SITE_DOMAINS[site.id]!,
    introMedia: [],
    posts: projects.map(({ title, href, badge, body }) => {
      const live: LiveLink = href
        ? { kind: 'external', href, hostname: new URL(href).hostname }
        : badge
          ? { kind: 'badge', label: badge, definition: '' }
          : { kind: 'none' }
      return {
        siteId: site.id,
        title,
        slug: slugify(title),
        period,
        minutes: null,
        excerpt: '',
        stack: [],
        metrics: [],
        heroMedia: null,
        live,
        body,
      }
    }),
  }))
}

const stageTwoPeriod = { from: 2019, label: '2019–2020' }
const stageThreePeriod = { from: 2021 }
const stageFourPeriod = { from: 2024 }

export const periodOf = ({ period }: ExperienceStageConfig) => period.label ?? String(period.from)

export const EXPERIENCE_STAGES: ExperienceStageConfig[] = [
  {
    id: 'stage1',
    asset: {
      name: 'stage1.png',
      alt: 'Stage 1 — Early PHP and web foundations (2016)',
    },
    title: 'The Journey Begins',
    hook: 'Spring 2016: second year of uni, and my first ever programming job.',
    period: { from: 2016, label: '2016–2019' },
    sites: createStageOneSites,
  },
  {
    id: 'stage2',
    asset: {
      name: 'stage2.png',
      alt: 'Stage 2 — Embracing the Front End (2019–2020)',
    },
    title: 'Embracing the Front End',
    hook: 'The year I went all in on the front end. First Elm, then React.',
    period: stageTwoPeriod,
    sites: createStageTwoSites,
  },
  {
    id: 'stage3',
    asset: {
      name: 'stage3.png',
      alt: 'Stage 3 — OverlayAnalytics era (2021)',
    },
    title: 'OverlayAnalytics',
    hook: '2021: the OverlayAnalytics chapter.',
    period: stageThreePeriod,
    sites: () =>
      draftingSites(stageThreePeriod, [
        {
          id: 'overlay-analytics',
          name: 'OverlayAnalytics',
          role: 'Drafting slot: Role',
          subtitle: 'Drafting slot: OverlayAnalytics headline.',
          intro: () => (
            <>
              <p>
                <b>Drafting slot — Role:</b> Your title, scope, and team setup at OverlayAnalytics.
              </p>
              <p>
                <b>Drafting slot — Core work:</b> Main product areas and engineering challenges owned.
              </p>
              <p>
                <b>Drafting slot — Takeaway:</b> What this chapter changed about how you build software.
              </p>
            </>
          ),
          projects: [
            {
              title: 'OverlayAnalytics',
              badge: 'Drafting slot: link',
              body: () => (
                <>
                  <h3>Context</h3>
                  <p>Drafting slot: Product context and customer problem.</p>
                  <h3>What I Built</h3>
                  <p>Drafting slot: Standout features, architecture calls, or hard problems solved.</p>
                </>
              ),
            },
          ],
        },
      ]),
  },
  {
    id: 'stage4',
    asset: {
      name: 'stage4.png',
      alt: 'Stage 4 — Valora and open-source UI primitives (2024)',
    },
    title: 'Valora & Open Source',
    hook: '2024: Valora, and open-source UI primitives.',
    period: stageFourPeriod,
    sites: () =>
      draftingSites(stageFourPeriod, [
        {
          id: 'valora',
          name: 'Valora',
          role: 'Drafting slot: Role',
          subtitle: 'Drafting slot: Valora headline.',
          intro: () => (
            <>
              <p>
                <b>Drafting slot — Role:</b> Your role and scope at Valora.
              </p>
              <p>
                <b>Drafting slot — Core work:</b> Systems owned, launches, or UX improvements shipped.
              </p>
              <p>
                <b>Drafting slot — Takeaway:</b> One standout lesson from this chapter.
              </p>
            </>
          ),
          projects: [
            {
              title: 'Valora',
              href: 'https://valora.xyz',
              body: () => (
                <>
                  <h3>Context</h3>
                  <p>Drafting slot: Key project or launch from Valora.</p>
                  <h3>What I Built</h3>
                  <p>Drafting slot: Technical details and impact in your own words.</p>
                </>
              ),
            },
          ],
        },
        {
          id: 'base-ui-solid',
          name: 'Base UI & OSS',
          role: 'Creator & Maintainer',
          subtitle: 'Drafting slot: Open-source & Prehog headline.',
          intro: () => (
            <>
              <p>
                <b>Drafting slot — Role:</b> Open-source work across Base UI for SolidJS, <code>shadcn-to-solid</code>,
                and Prehog.
              </p>
              <p>
                <b>Drafting slot — Core work:</b> What you built and why you built it.
              </p>
              <p>
                <b>Drafting slot — Takeaway:</b> What draws you to accessible primitives and tactile UI.
              </p>
            </>
          ),
          projects: [
            {
              title: 'base-ui-solid',
              href: 'https://github.com/msviderok',
              body: () => (
                <>
                  <h3>Why I Built It</h3>
                  <p>Drafting slot: Story behind porting Base UI primitives to SolidJS and building Prehog.</p>
                </>
              ),
            },
          ],
        },
      ]),
  },
]
