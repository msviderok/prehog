import type { Assets } from '@/routeAssets.gen'
import type { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import type { JSX } from 'solid-js'
import { createStageOneItems, type StageOneMediaSlot } from './-stageOne'

export type TourStageId = 'stage1' | 'stage2' | 'stage3' | 'stage4'

export type TourStageAssetName = Extract<
  keyof Assets['/_authed/tour/'],
  'stage1.png' | 'stage2.png' | 'stage3.png' | 'stage4.png'
>

export interface TourStageProject {
  title: JSX.Element
  link?: {
    href: string
    children: JSX.Element
  }
  badge?: JSX.Element
  linkDisplay?: string
  period?: string
  stack?: string[]
  metrics?: { value: string; label: string }[]
  pullQuote?: string
  media?: StageOneMediaSlot[]
  content: JSX.Element
}

export interface TourStageTabItem {
  value: string
  trigger: JSX.Element
  role?: JSX.Element
  period?: string
  title?: JSX.Element
  description: JSX.Element
  projects?: TourStageProject[]
}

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
  items: () => TourStageTabItem[]
}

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
    items: createStageOneItems,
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
    period: {
      from: 2019,
      class: 'top-[70%] left-[34.1%]',
    },
    items: () => [
      {
        value: 'post-pettersonapps',
        trigger: 'Post-PettersonApps',
        role: 'Drafting slot: Role',
        title: 'Drafting slot: 2019 chapter headline.',
        description: (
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
            content: (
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
    ],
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
    period: {
      from: 2021,
      class: 'top-[70%] left-[49.55%]',
    },
    items: () => [
      {
        value: 'overlay-analytics',
        trigger: 'OverlayAnalytics',
        role: 'Drafting slot: Role',
        title: 'Drafting slot: OverlayAnalytics headline.',
        description: (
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
            content: (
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
    ],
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
    period: {
      from: 2024,
      class: 'top-[70%] left-[64.9%]',
    },
    items: () => [
      {
        value: 'valora',
        trigger: 'Valora',
        role: 'Drafting slot: Role',
        title: 'Drafting slot: Valora headline.',
        description: (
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
            link: { href: 'https://valora.xyz', children: 'valora.xyz' },
            content: (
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
        value: 'base-ui-solid',
        trigger: 'Base UI & OSS',
        role: 'Creator & Maintainer',
        title: 'Drafting slot: Open-source & Prehog headline.',
        description: (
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
            link: { href: 'https://github.com/msviderok', children: 'github.com/msviderok' },
            content: (
              <>
                <h3>Why I Built It</h3>
                <p>Drafting slot: Story behind porting Base UI primitives to SolidJS and building Prehog.</p>
              </>
            ),
          },
        ],
      },
    ],
  },
]
