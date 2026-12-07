import type { Assets } from '@/routeAssets.gen'
import type { Popover as PopoverPrimitive } from '@msviderok/base-ui-solid/popover'
import type { JSX } from 'solid-js'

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
  content: JSX.Element
}

export interface TourStageTabItem {
  value: string
  trigger: JSX.Element
  role?: JSX.Element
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
      class: 'top-[70%] left-[19.6%]',
    },
    items: () => [
      {
        value: 'yedynka',
        trigger: 'Yedynka',
        role: 'PHP Backend Developer',
        title: "Wordpress, Yii2 and legacy PHP codebase from '98.",
        description: (
          <>
            <p>
              2016, the end of the second year of the university and I landed my first <i>real</i> programming job.
            </p>
            <p>
              This was the place where it <b>"clicked"</b> for me and I unlocked the problem-solving part of my brain I
              never before thought existed.
            </p>
            <p>
              Back at 2016 the company was oriented on the internal market so I've got an opportunity to work on a bunch
              of interesting projects involving a few well-known brands in Ukraine (and outside!) right from the start!
            </p>
          </>
        ),
        projects: [
          {
            title: 'Ukranïer',
            link: { href: 'https://www.ukrainer.net/en/', children: 'ukrainer.net' },
            content: (
              <>
                <h3>Context</h3>
                <p>
                  It started at 2016 as an encyclopedic blog about one team's expedition into the deep – and generally
                  unknown – parts of Ukraine.
                </p>
                <p>
                  <span>Today, 10 years after, they grew to </span>
                  <q>
                    <i>
                      a community and organization that has been researching Ukraine and the Ukrainian context since
                      2016, telling stories to Ukrainian audiences and broadcasting them to the world in dozens of
                      languages.
                    </i>
                  </q>
                </p>
              </>
            ),
          },
          {
            title: 'Auto-Dealer CMS & Airport Stand Builder',
            badge: 'Client work (private)',
            content: (
              <>
                <h3>Legacy Dealer CMS</h3>
                <p>
                  Most of my time went into a late-'90s / early-2000s legacy PHP CMS powering Ukrainian dealer sites for
                  brands like Porsche, Volvo, Jaguar, and Land Rover. Without upstream APIs, we pulled CSS and JS from
                  the global <code>.com</code> sites, diffed what changed, and recreated new sections and parallax
                  effects by hand.
                </p>
                <h3>Airport Stand Page Builder</h3>
                <p>
                  For new car launches, dealers set up browser-locked laptop stands at the capital airport. I built a
                  Yii2 page builder from scratch with full autonomy so the team could control what appeared on those
                  screens.
                </p>
                <p>
                  I did not know jQuery gallery plugins existed yet, so I wrote the image-ordering gallery in vanilla
                  JavaScript from scratch — got praised for how cleanly it worked, then gently told I could have used a
                  plugin.
                </p>
              </>
            ),
          },
          {
            title: 'HAR Archive 360° Panorama Tool',
            badge: 'Internal Java tool',
            content: (
              <>
                <h3>The Problem</h3>
                <p>
                  Recreating 360° car interior and exterior panoramas without source images meant spinning a view in
                  Chrome DevTools for 5–10 minutes to trigger hundreds of chunked tile requests, then manually saving
                  each image one by one.
                </p>
                <h3>The Fix</h3>
                <p>
                  Still in my first three-month probation, I noticed Chrome's <i>Save all as HAR</i> menu item, learned
                  it was JSON underneath, and wrote a Java parser using my early uni coursework to filter image requests
                  and batch-save every tile into the right folder structure.
                </p>
                <p>You still had to spin the panorama, but saving went from tedious clicks to instant — and the whole team adopted it.</p>
              </>
            ),
          },
          {
            title: 'News Push Notifications',
            badge: 'Client work (private)',
            content: (
              <>
                <h3>Yii2 + Node.js WebSockets</h3>
                <p>
                  Alongside Yii2 backend work for a major Ukrainian news site, I got my first hands-on look at Node.js
                  and WebSockets — wiring up real-time push notifications for breaking news.
                </p>
              </>
            ),
          },
        ],
      },
      {
        value: 'pettersonapps',
        trigger: 'PettersonApps',
        role: 'Full-Stack Developer',
        title: 'Ruby on Rails, React, Node.js, TypeScript, Angular, and Elm across 3+ long-term and ~10 shorter builds.',
        description: (
          <>
            <p>
              Referred by a friend into an outsourcing agency running Ruby on Rails and React. I had never touched
              either, told them I was happy to learn, and jumped straight in.
            </p>
            <p>
              Across three-plus long-term client engagements and roughly ten shorter ones, I worked with PHP, Rails,
              React, Node.js, TypeScript, Angular, and Elm — moving from backend-leaning agency work to owning full
              systems end to end.
            </p>
            <p>
              Around year three, routine full-stack work started feeling repetitive. Learning Elm for a client CRM was
              tough at first, then clicked and reignited my love for programming.
            </p>
          </>
        ),
        projects: [
          {
            title: 'Myth World',
            link: { href: 'https://pettersonapps.com', children: 'pettersonapps.com' },
            content: (
              <>
                <h3>Context</h3>
                <p>
                  My first Ruby on Rails + React project, built for the Myth World competition.
                </p>
                <h3>What I Built</h3>
                <p>
                  After onboarding through small fixes, I built an interactive Google Maps contestant geo-map where
                  countries highlight and open contestant profiles via the API — my first hands-on exposure to React
                  and the Google Maps API.
                </p>
              </>
            ),
          },
          {
            title: 'Recruiting & Hiring Platform',
            link: { href: 'https://pettersonapps.com', children: 'pettersonapps.com' },
            content: (
              <>
                <h3>Context</h3>
                <p>
                  Long-term engagement where I became the sole engineer and core maintainer for a hiring platform
                  covering video interviews, HackerRank-style candidate assessments, and job-board aggregators such as
                  Indeed.
                </p>
                <h3>AWS Reverse-Engineering</h3>
                <p>
                  Inherited an undocumented pre-Docker AWS setup (EC2, load balancers, RDS, and permission groups),
                  mapped out how every piece fit together, and wrote the team's first real internal infrastructure docs.
                </p>
              </>
            ),
          },
          {
            title: 'Real-Time Analytics Dashboards',
            link: { href: 'https://pettersonapps.com', children: 'pettersonapps.com' },
            content: (
              <>
                <h3>What I Built</h3>
                <p>
                  Built dashboards updating every second with custom Recharts visualizations.
                </p>
                <h3>Takeaway</h3>
                <p>
                  The first project that pulled me deep into coordinate math and custom positioning logic to keep dense
                  charts legible under live updates.
                </p>
              </>
            ),
          },
          {
            title: 'Podcasting Platform & Elm CRM',
            link: { href: 'https://pettersonapps.com', children: 'pettersonapps.com' },
            content: (
              <>
                <h3>What I Built</h3>
                <p>
                  Built the CMS/CRM backend for podcasters paired with a Spotify-like iOS and Android listening app
                  featuring interactive web-view overlays — tapping a mentioned person or clip opened inline media, and
                  viewers rated specific moments from 0–5 stars to plot liking-over-time charts.
                </p>
                <p>
                  Created the CRM authoring tool for those interactions plus a live in-browser phone simulator so
                  creators could preview device behavior before publishing.
                </p>
                <h3>Why It Stuck</h3>
                <p>
                  Writing the client-facing CRM in Elm was hard at first, then brought the spark back right in year
                  three when typical full-stack work had started to feel stale.
                </p>
              </>
            ),
          },
        ],
      },
    ],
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
