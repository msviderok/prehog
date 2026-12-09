import type { Assets } from '@/routeAssets.gen'
import type { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import type { JSX } from 'solid-js'
import { SITE_DOMAINS, slugify } from './-browser/sites'
import { createStageOneSites } from './-browser/stageOneSites'
import type { BrowserSite, LiveLink } from './-browser/types'

export type TourStageId = 'stage1' | 'stage2' | 'stage3' | 'stage4'

export type TourStageAssetName = Extract<
  keyof Assets['/_authed/tour/'],
  'stage1.png' | 'stage2.png' | 'stage3.png' | 'stage4.png'
>

export interface TourStageConfig {
  id: TourStageId
  asset: {
    name: TourStageAssetName
    alt: string
    x: number
    y: number
    shadowY: number
    shadowTxClass: string
  }
  markerX: number
  popover: {
    anchorX: number
    title: string
    titleItalic?: boolean
    description: () => JSX.Element
    positionerProps: PopoverPrimitive.Positioner.Props
  }
  period: {
    from: string | number
    to?: string | number
    label?: string
    class: string
  }
  sites: () => BrowserSite[]
}

function draftingSites(
  stagePeriod: TourStageConfig['period'],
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

const stageTwoPeriod = { from: 2019, class: 'top-[70%] left-[34.1%]' }
const stageThreePeriod = { from: 2021, class: 'top-[70%] left-[49.55%]' }
const stageFourPeriod = { from: 2024, class: 'top-[70%] left-[64.9%]' }

export const TOUR_STAGES: TourStageConfig[] = [
  {
    id: 'stage1',
    asset: {
      name: 'stage1.png',
      alt: 'Stage 1 — Early PHP and web foundations (2016)',
      x: 18,
      y: 30,
      shadowY: 30,
      shadowTxClass: '[--tx:0]',
    },
    markerX: 20,
    popover: {
      anchorX: 22,
      title: 'The Journey Begins',
      titleItalic: true,
      description: () => (
        <>
          <p>It is spring of 2016.</p>
          <p>I'm at the end of my second year of uni and I land my first ever programming job!</p>
        </>
      ),
      positionerProps: {
        side: 'right',
        align: 'start',
        class: 'max-w-100',
        collisionAvoidance: { fallbackAxisSide: 'none', align: 'none', side: 'none' },
      },
    },
    period: {
      from: 2016,
      label: '2016–2019',
      class: 'top-[70%] left-[19.6%]',
    },
    sites: createStageOneSites,
  },
  {
    id: 'stage2',
    asset: {
      name: 'stage2.png',
      alt: 'Stage 2 — Post-PettersonApps era (2019)',
      x: 31.5,
      y: 25,
      shadowY: 35,
      shadowTxClass: '[--tx:0]',
    },
    markerX: 34.5,
    popover: {
      anchorX: 34.5,
      title: 'Post-PettersonApps',
      description: () => <p>Drafting slot: one-line framing for the 2019 chapter.</p>,
      positionerProps: {
        side: 'top',
        align: 'center',
        class: 'max-w-100',
      },
    },
    period: stageTwoPeriod,
    sites: () =>
      draftingSites(stageTwoPeriod, [
        {
          id: 'post-pettersonapps',
          name: 'Post-PettersonApps',
          role: 'Drafting slot: Role',
          subtitle: 'Drafting slot: 2019 chapter headline.',
          intro: () => (
            <>
              <p>
                <b>Drafting slot — Role:</b> Company, title, and primary stack for the 2019 chapter.
              </p>
              <p>
                <b>Drafting slot — Core work:</b> Key systems, teams, or stack shifts from this period.
              </p>
              <p>
                <b>Drafting slot — Takeaway:</b> One turning point or lesson to carry forward.
              </p>
            </>
          ),
          projects: [
            {
              title: 'Drafting slot: Flagship project',
              badge: 'Drafting slot: link',
              body: () => (
                <>
                  <h3>Context</h3>
                  <p>Drafting slot: What the project was and why it mattered.</p>
                  <h3>What I Built</h3>
                  <p>Drafting slot: Your ownership, technical hurdle, and outcome.</p>
                </>
              ),
            },
          ],
        },
      ]),
  },
  {
    id: 'stage3',
    asset: {
      name: 'stage3.png',
      alt: 'Stage 3 — OverlayAnalytics era (2021)',
      x: 46,
      y: 20,
      shadowY: 40,
      shadowTxClass: '[--tx:60px]',
    },
    markerX: 50,
    popover: {
      anchorX: 50,
      title: 'OverlayAnalytics',
      description: () => <p>Drafting slot: one-line framing for the 2021 OverlayAnalytics chapter.</p>,
      positionerProps: {
        side: 'top',
        align: 'center',
        class: 'max-w-100',
      },
    },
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
      x: 61.5,
      y: 20,
      shadowY: 40,
      shadowTxClass: '[--tx:60px]',
    },
    markerX: 65.4,
    popover: {
      anchorX: 65.4,
      title: 'Valora & Open Source',
      description: () => <p>Drafting slot: one-line framing for the 2024 Valora &amp; OSS chapter.</p>,
      positionerProps: {
        side: 'top',
        align: 'center',
        class: 'max-w-100',
      },
    },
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
