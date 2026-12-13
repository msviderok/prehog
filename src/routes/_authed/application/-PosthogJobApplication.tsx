import { Prose } from '@/components/Prose'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { DialogClose, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from 'cn'
import { CheckCircle2Icon, ChevronDownIcon, ClockIcon, MapPinIcon, PenLineIcon } from 'lucide-solid'
import { createEffect, createMemo, createSignal, For, on, Show, type JSX } from 'solid-js'

export type JobApplicationSectionId =
  | 'content-section-0'
  | 'content-section-1'
  | 'content-section-2'
  | 'content-section-3'
  | 'content-section-4'
  | 'content-section-5'

type NavSectionId = Exclude<JobApplicationSectionId, 'content-section-0'>

interface ReceiptItem {
  label: string
  detail: string
  tag?: string
}

interface SectionBrief {
  id: NavSectionId
  shortLabel: string
  title: string
  crewRole: string
  summary: string
  receipts: ReceiptItem[]
  authorPrompt: {
    heading: string
    prompt: string
  }
}

const SECTION_BRIEFS: SectionBrief[] = [
  {
    id: 'content-section-1',
    shortLabel: 'Values',
    title: 'Things we care about',
    crewRole: 'Do-Not-Cross Hog',
    summary: 'Transparency, autonomy, shipping fast, time for building, and being weird.',
    receipts: [
      {
        label: 'Transparency',
        tag: 'handcrafted-checkpoint · 8b0c788',
        detail:
          'Tagged Dec 2, 2026 as a permanent, verifiable Git boundary separating 7 months of hand-written code (94 commits, 13,763 lines of TS/TSX/CSS) from the final 2-week AI-assisted ship sprint.',
      },
      {
        label: 'Autonomy & shipping fast',
        tag: 'base-ui-solid · convex-solidjs',
        detail:
          'Chose SolidJS + TanStack Start + Convex and ported the missing ecosystem adapters (@msviderok/base-ui-solid, @msviderok/shadcn-to-solid, convex-solidjs) instead of waiting on upstream.',
      },
      {
        label: 'Being weird',
        tag: 'Zero-canvas CSS RPG',
        detail:
          'Built a multiplayer 2D game world in pure CSS + SolidJS with 4 skins, synchronized hat keyframes, 28 audio cues, and a construction crew of hogs just for a job application.',
      },
    ],
    authorPrompt: {
      heading: '[Author note] Your personal take on PostHog values',
      prompt:
        'Write your angle here: which PostHog handbook value resonates most with how you actually work, and what is one real moment from a past team where you pushed for autonomy or shipping fast?',
    },
  },
  {
    id: 'content-section-2',
    shortLabel: 'Who we want',
    title: "Who We're Looking For & What You'll Do",
    crewRole: 'Drill Hog',
    summary: 'Enthusiastic drivers, optimistic problem solvers, grown ups, and genuine builders.',
    receipts: [
      {
        label: 'Genuine builder',
        tag: '94 handcrafted commits',
        detail:
          'Seven months of nights-and-weekends building: a delta-time requestAnimationFrame loop (createRAFLoop.ts), custom Vite asset codegen plugin (assets.plugin.ts), and 114 PNG assets.',
      },
      {
        label: 'Optimistic problem solver',
        tag: '75a8f91 · cross-browser fixes',
        detail:
          'Tracked down and fixed Firefox empty media-device enumeration quirks, @dnd-kit/solid SSR double-mounts, browser back/forward navigation blocking, and an expensive CSS drop-shadow bottleneck.',
      },
    ],
    authorPrompt: {
      heading: '[Author note] Ownership & low-ego teamwork story',
      prompt:
        'Write your angle here: add a concrete example of a messy cross-team or production problem you drove end-to-end without waiting for permission.',
    },
  },
  {
    id: 'content-section-3',
    shortLabel: "What you'll do",
    title: "What you'll be doing",
    crewRole: 'Drill Hog',
    summary: 'Owning products end-to-end, collaborating with design, talking to users, support hero, and docs.',
    receipts: [
      {
        label: 'End-to-end product ownership',
        tag: 'InteractiveNode + Multiplayer',
        detail:
          'Designed and wired the full loop in Prehog: Clerk <-> Convex auth webhooks (convex/clerk.ts), live multiplayer presence and collisions (convex/gameState.ts), and the composable InteractiveNode world layer.',
      },
      {
        label: 'PostHog telemetry wired in',
        tag: 'posthog-js · @posthog/convex',
        detail:
          'Integrated PostHog on both the client and Convex backend (convex/posthog.ts) so in-world interactions are observable.',
      },
    ],
    authorPrompt: {
      heading: '[Author note] Talking to users, Support Hero & docs',
      prompt:
        'Write your angle here: share how you work directly with users, handle support/on-call rotations, and document features you ship.',
    },
  },
  {
    id: 'content-section-4',
    shortLabel: 'Requirements',
    title: 'Requirements',
    crewRole: 'Truck Hog',
    summary: 'Built things agents actually use, full-stack experience, 0 -> 1 execution, and strong writing.',
    receipts: [
      {
        label: '0 -> 1 execution',
        tag: '460-line WebRTC stack',
        detail:
          'Took Prehog from zero to a multi-room multiplayer web app with live chat, a 460-line from-scratch peer-to-peer WebRTC audio/video engine (createRtcState.ts), and a custom Vite asset pipeline.',
      },
      {
        label: 'Full-stack TypeScript',
        tag: 'SolidJS · TanStack Start · Convex',
        detail:
          'End-to-end TypeScript across reactive UI, Convex queries/mutations/webhooks, Tailwind v4, Vite+ (vp), validated env schemas (@t3-oss/env-core), and open-source library ports.',
      },
      {
        label: 'Built for agents',
        tag: 'Next sprint slot',
        detail:
          'Prehog Chatbot + MCP server slot is scoped for the ship sprint so agents can inspect and interact with the world directly.',
      },
    ],
    authorPrompt: {
      heading: '[Author note] Agent tooling scars & writing samples',
      prompt:
        'Write your angle here: link or describe APIs, MCP servers, evals, or machine-readable docs you have built for agents, plus a piece of technical writing you are proud of.',
    },
  },
  {
    id: 'content-section-5',
    shortLabel: 'Nice to have',
    title: 'Nice to have',
    crewRole: 'Noting Hog',
    summary: 'High-growth SaaS background, Django / TypeScript React, and AI-native product experience.',
    receipts: [
      {
        label: 'TypeScript & component-system depth',
        tag: 'base-ui-solid · tailwind-variants',
        detail:
          'Ported Base UI and shadcn primitives to SolidJS, migrated styling to tailwind-variants slots, and unified sprite animation with typed CSS @property declarations.',
      },
      {
        label: 'Pragmatic AI-native workflow',
        tag: 'handcrafted-checkpoint -> main',
        detail:
          'Drew a clear line at handcrafted-checkpoint (8b0c788) before bringing in AI tooling to lock UI design tokens, build sprite helpers, and ship cleanly.',
      },
    ],
    authorPrompt: {
      heading: '[Author note] SaaS, React/Django & AI-native background',
      prompt:
        'Write your angle here: call out your high-growth SaaS experience, TypeScript/React (or Django) depth, and any AI-native products or integrations you have shipped.',
    },
  },
]

const SECTION_BRIEF_MAP: Record<NavSectionId, SectionBrief> = {
  'content-section-1': SECTION_BRIEFS[0]!,
  'content-section-2': SECTION_BRIEFS[1]!,
  'content-section-3': SECTION_BRIEFS[2]!,
  'content-section-4': SECTION_BRIEFS[3]!,
  'content-section-5': SECTION_BRIEFS[4]!,
}

const SECTION_IDS: JobApplicationSectionId[] = [
  'content-section-0',
  'content-section-1',
  'content-section-2',
  'content-section-3',
  'content-section-4',
  'content-section-5',
]

const SECTION_LABELS: Record<JobApplicationSectionId, string> = {
  'content-section-0': 'About PostHog',
  'content-section-1': 'Things we care about',
  'content-section-2': "Who We're Looking For & What You'll Do",
  'content-section-3': "What you'll be doing",
  'content-section-4': 'Requirements',
  'content-section-5': 'Nice to have',
}

function normalizeSectionId(value?: string): JobApplicationSectionId {
  if (value && (SECTION_IDS as string[]).includes(value)) {
    return value as JobApplicationSectionId
  }
  return 'content-section-1'
}

function toNavSectionId(id: JobApplicationSectionId): NavSectionId {
  return id === 'content-section-0' ? 'content-section-1' : id
}

export function PosthogJobApplication(props: { activeSection?: string; onClose?: () => void }) {
  const [selectedSection, setSelectedSection] = createSignal<JobApplicationSectionId>(
    normalizeSectionId(props.activeSection),
  )

  createEffect(
    on(
      () => props.activeSection,
      (next) => {
        if (next) {
          setSelectedSection(normalizeSectionId(next))
        }
      },
      { defer: true },
    ),
  )

  const activeNavId = createMemo<NavSectionId>(() => toNavSectionId(selectedSection()))
  const activeBrief = createMemo(() => SECTION_BRIEF_MAP[activeNavId()])

  const handleClose = () => {
    props.onClose?.()
  }

  return (
    <div
      data-surface="paper"
      class="@container flex size-full min-h-0 flex-col overflow-hidden rounded-lg border-[3px] border-ph-pure-black bg-notebook-bg text-foreground shadow-lg"
    >
      {/* Mustard Ribbon Header */}
      <header class="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b-[3px] border-ph-pure-black bg-ph-mustard-yellow px-5 py-3 text-ph-pure-black">
        <div class="flex min-w-0 flex-col gap-0.5">
          <DialogTitle class="font-display text-2xl leading-tight font-extrabold tracking-tight text-ph-pure-black">
            PostHog Product Engineer Application
          </DialogTitle>
          <p class="font-display text-sm font-semibold text-ph-pure-black/80">
            Field Dossier — {activeBrief().crewRole}: {activeBrief().title}
          </p>
        </div>

        <DialogClose
          render={(closeProps) => (
            <KeycapButton.Keycap size="default" hotkey="Escape" onPress={handleClose} {...closeProps} />
          )}
        />
      </header>

      {/* Responsive 2-Column Split */}
      <div class="grid min-h-0 flex-1 grid-cols-1 overflow-hidden @4xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        {/* Left Column: My Receipts & Notes */}
        <section
          aria-label="My Receipts and Notes"
          class="flex min-h-0 flex-col overflow-hidden border-b-2 border-dashed border-ph-pure-black/25 @4xl:border-r-2 @4xl:border-b-0"
        >
          <div class="flex shrink-0 flex-col gap-2.5 border-b-2 border-ph-pure-black/15 bg-ph-light-beige/50 px-5 py-3">
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-display text-base font-extrabold text-ph-pure-black">My Receipts &amp; Notes</h2>
              <span class="font-display text-xs font-bold text-ph-warm-red">
                {activeBrief().receipts.length} verified receipts
              </span>
            </div>

            <div role="group" aria-label="Job application sections" class="flex flex-wrap gap-1.5">
              <For each={SECTION_BRIEFS}>
                {(section) => {
                  const isActive = () => activeNavId() === section.id
                  return (
                    <button
                      type="button"
                      aria-pressed={isActive()}
                      onClick={() => setSelectedSection(section.id)}
                      class={cn(
                        'cursor-pointer rounded-base border-2 px-3 py-1 font-display text-xs font-bold transition-[transform,background-color,border-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.97]',
                        isActive()
                          ? 'border-ph-pure-black bg-ph-mustard-yellow text-ph-pure-black shadow-2xs'
                          : 'border-ph-pure-black/25 bg-notebook-bg text-foreground/80 hover:border-ph-pure-black/60 hover:bg-ph-light-beige/70',
                      )}
                    >
                      {section.shortLabel}
                    </button>
                  )
                }}
              </For>
            </div>
          </div>

          <ScrollArea class="min-h-0 flex-1 [scrollbar-gutter:stable] overscroll-contain">
            <div class="flex flex-col gap-4 p-5">
              <div class="flex flex-col gap-1">
                <h3 class="font-display text-2xl leading-tight font-extrabold text-ph-warm-red">
                  {activeBrief().title}
                </h3>
                <p class="font-display text-sm font-medium text-muted-foreground">{activeBrief().summary}</p>
              </div>

              {/* Verified Prehog Receipts */}
              <div class="flex flex-col gap-3">
                <For each={activeBrief().receipts}>
                  {(receipt) => (
                    <article class="flex flex-col gap-2 rounded-base border-2 border-ph-pure-black bg-card/75 p-4 shadow-2xs">
                      <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex items-center gap-2">
                          <CheckCircle2Icon aria-hidden="true" class="size-4 shrink-0 text-ph-warm-red" />
                          <h4 class="font-display text-base font-extrabold text-ph-pure-black">{receipt.label}</h4>
                        </div>
                        <Show when={receipt.tag}>
                          {(tag) => (
                            <span class="rounded-sm border border-ph-pure-black/25 bg-ph-light-beige/80 px-2 py-0.5 font-mono text-[11px] font-semibold text-ph-pure-black/80">
                              {tag()}
                            </span>
                          )}
                        </Show>
                      </div>
                      <Prose scrollable={false} class="text-sm leading-relaxed">
                        <p class="m-0">{receipt.detail}</p>
                      </Prose>
                    </article>
                  )}
                </For>
              </div>

              {/* Author Note Prompt Card */}
              <aside class="flex flex-col gap-2 rounded-base border-2 border-dashed border-ph-cornflower-blue bg-ph-light-cornflower-blue/20 p-4">
                <div class="flex items-center gap-2">
                  <PenLineIcon aria-hidden="true" class="size-4 shrink-0 text-ph-dark-cornflower-blue" />
                  <h4 class="font-display text-sm font-extrabold text-ph-dark-cornflower-blue">
                    {activeBrief().authorPrompt.heading}
                  </h4>
                </div>
                <Prose scrollable={false} class="text-sm leading-relaxed text-foreground/90">
                  <p class="m-0">{activeBrief().authorPrompt.prompt}</p>
                </Prose>
              </aside>
            </div>
          </ScrollArea>
        </section>

        {/* Right Column: PostHog Product Engineer Spec */}
        <section aria-label="PostHog Product Engineer Spec" class="flex min-h-0 flex-col overflow-hidden">
          <div class="flex shrink-0 items-center justify-between gap-2 border-b-2 border-ph-pure-black/15 bg-ph-light-beige/50 px-5 py-3">
            <h2 class="font-display text-base font-extrabold text-ph-pure-black">PostHog Product Engineer Spec</h2>
            <span class="rounded-sm border border-ph-pure-black/30 bg-ph-mustard-yellow/60 px-2 py-0.5 font-display text-xs font-bold text-ph-pure-black">
              {SECTION_LABELS[selectedSection()]}
            </span>
          </div>

          <Template activeSection={selectedSection()} />
        </section>
      </div>

      {/* Subtle Field Journal Footer */}
      <footer class="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-ph-pure-black/15 bg-ph-light-beige/55 px-5 py-2 text-xs text-muted-foreground">
        <span class="font-display font-medium text-foreground/80">
          Verified receipts from <code class="font-mono text-ph-pure-black">handcrafted-checkpoint</code> (
          <code class="font-mono">8b0c788</code>)
        </span>
        <span class="font-display">
          <kbd class="rounded-sm border border-ph-pure-black/30 bg-card px-1.5 py-0.5 font-mono text-foreground">
            Esc
          </kbd>{' '}
          close dossier
        </span>
      </footer>
    </div>
  )
}

function Section(props: {
  id: JobApplicationSectionId
  title: string
  activeSection: JobApplicationSectionId
  defaultOpen?: boolean
  children: JSX.Element
}) {
  const isActive = createMemo(
    () =>
      props.activeSection === props.id ||
      (props.activeSection === 'content-section-2' && props.id === 'content-section-3'),
  )
  const [open, setOpen] = createSignal(props.defaultOpen ?? true)
  let containerRef: HTMLDivElement | undefined

  createEffect(() => {
    if (!isActive()) return
    setOpen(true)
    if (props.activeSection !== props.id) return
    queueMicrotask(() => {
      const prefersReducedMotion =
        typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      containerRef?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      })
    })
  })

  return (
    <div
      ref={containerRef}
      data-active-section={isActive() ? '' : undefined}
      class={cn(
        'scroll-mt-4 border-t border-border transition-colors duration-200 first:border-t-0',
        isActive() && 'rounded-r-base border-l-4 border-l-ph-mustard-yellow bg-ph-mustard-yellow/15 pl-2',
      )}
    >
      <Collapsible open={open()} onOpenChange={setOpen}>
        <CollapsibleTrigger class="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-2.5 text-left font-heading text-lg font-bold text-foreground transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
          <span id={props.id} class="flex items-center gap-2">
            {props.title}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            class="size-5 shrink-0 transition-transform duration-200 group-data-panel-open:rotate-180"
          />
        </CollapsibleTrigger>
        <CollapsibleContent class="px-2 pt-1 pb-4">{props.children}</CollapsibleContent>
      </Collapsible>
    </div>
  )
}

function Template(props: { activeSection: JobApplicationSectionId }) {
  return (
    <Prose class="min-h-0 max-w-none flex-1 [scrollbar-gutter:stable] overscroll-contain p-5">
      <article class="space-y-6">
        <header class="space-y-4">
          <h1 class="m-0 text-3xl tracking-tight">Product Engineer</h1>
          <p class="m-0 text-sm font-medium text-muted-foreground">Multiple teams</p>
          <ul class="not-typeset m-0 flex list-none flex-col gap-4 p-0 md:flex-row md:items-center md:gap-12">
            <li class="flex items-start gap-2.5">
              <MapPinIcon aria-hidden="true" class="mt-0.5 size-5 shrink-0 text-foreground" />
              <div class="grid gap-0.5">
                <span class="text-xs text-muted-foreground">Location</span>
                <strong class="text-sm text-foreground">Remote</strong>
              </div>
            </li>
            <li class="flex items-start gap-2.5">
              <ClockIcon aria-hidden="true" class="mt-0.5 size-5 shrink-0 text-foreground" />
              <div class="grid gap-0.5">
                <span class="text-xs text-muted-foreground">Timezone(s)</span>
                <strong class="text-sm text-foreground">GMT +2 to GMT -8</strong>
              </div>
            </li>
          </ul>
        </header>

        <div>
          <Section id="content-section-0" title="About PostHog" activeSection={props.activeSection}>
            <p>
              Product development used to mean manually writing code, running analysis, diagnosing bugs, and rolling out
              changes using dozens of tools.
            </p>
            <p>
              PostHog is the only platform that acts like a co-pilot for you (and your AI agents) to do it all –
              autonomously.
            </p>
            <p>
              We started with open-source product analytics,{' '}
              <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/handbook/story">
                launched out of Y Combinator&apos;s W20 cohort
              </a>
              . We&apos;ve since shipped{' '}
              <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/products">
                more than a dozen products
              </a>
              , including:
            </p>
            <ul>
              <li>
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/code">
                  PostHog Code
                </a>
                , the only AI devtool that understands your product, not just your codebase.
              </li>
              <li>
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/docs/data-warehouse">
                  A built-in data warehouse
                </a>
                , so users can query product and customer data together using custom SQL insights.
              </li>
              <li>
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/ai">
                  PostHog AI
                </a>
                , an AI-powered analyst that answers product questions, helps users find useful session recordings, and
                writes custom SQL queries.
              </li>
            </ul>
            <p>We are:</p>
            <ol>
              <li>
                <strong>Product-led.</strong> More than 450,000 organizations have installed PostHog, mostly driven by
                word-of-mouth. We have intensely strong product-market fit.
              </li>
              <li>
                <a target="_blank" rel="noopener noreferrer" href="https://paulgraham.com/aord.html">
                  <strong>Default alive</strong>
                </a>
                . Revenue is growing incredibly quickly, and we&apos;re very efficient. We raise money to push ambition
                and grow faster, not to keep the lights on.
              </li>
              <li>
                <strong>Well-funded.</strong> We&apos;ve raised more than $180m from some of the world&apos;s top
                investors. We&apos;re set up for a long, ambitious journey.
              </li>
            </ol>
            <p>
              We&apos;re focused on building an awesome product for end users, hiring exceptional teammates, shipping
              fast, and{' '}
              <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/deskhog">
                being as weird as possible
              </a>
              .
            </p>
          </Section>

          <Section id="content-section-1" title="Things we care about" activeSection={props.activeSection}>
            <ul>
              <li>
                <strong>Transparency:</strong> Everyone can read about our roadmap, how we pay (or even let go of)
                people, our strategy, and how we work, in our{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/handbook">
                  public company handbook
                </a>
                . Internally, we share revenue, notes and slides from board meetings, and fundraising plans, so everyone
                has the context they need to make good decisions.
              </li>
              <li>
                <strong>Autonomy:</strong> We don&apos;t tell anyone what to do. Everyone chooses what to work on next
                based on what&apos;s going to have the biggest impact on our customers, and what they find interesting
                and motivating to work on.{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/handbook/wide-company">
                  Engineers lead product teams
                </a>{' '}
                and{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/handbook/which-products">
                  make product decisions
                </a>
                . Teams are flexible and easy to change when needed.
              </li>
              <li>
                <strong>Shipping fast:</strong>{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/handbook/values#why-not-now">
                  Why not now?
                </a>{' '}
                We want to build a lot of products; we can&apos;t do that shipping at a normal pace. We&apos;ve built
                the company around small teams – autonomous, highly-efficient groups of{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/founders/cracked-manifesto">
                  cracked engineers
                </a>{' '}
                who can outship much larger companies because they own their products end-to-end.
              </li>
              <li>
                <strong>Time for building:</strong> Nothing gets shipped in a meeting. We&apos;re a natively remote
                company. We default to async communication – PRs &gt; Issues &gt; Slack. Tuesdays and Thursdays are{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://posthog.com/handbook/company/culture#were-on-the-makers-schedule"
                >
                  meeting-free days
                </a>
                , and we prioritize heads down building time over perfect coordination. This will be the most productive
                job you&apos;ve ever had.
              </li>
              <li>
                <strong>Ambition:</strong> We want to solve big problems. We strongly believe that aiming for the best
                possible upside, and sometimes missing, is better than never trying. We&apos;re optimistic about
                what&apos;s possible and our ability to get there.
              </li>
              <li>
                <strong>Being weird:</strong> Weird means redesigning an already world-class website for the 5th time.
                It means shipping <em>literally</em> every product that relates to customer data. It means building an{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/deskhog">
                  objectively unnecessary developer toy
                </a>{' '}
                with dubious shareholder value. Doing weird stuff is a competitive advantage. And it&apos;s fun.
              </li>
            </ul>
          </Section>

          <Section
            id="content-section-2"
            title="Who We're Looking For &amp; What You'll Do"
            activeSection={props.activeSection}
          >
            <p>
              We&apos;re hiring for a range of roles here. What you end up working on will depend on your exact skillset
              and preferences, so choose your own adventure.
            </p>
            <p>In general we seek Product Engineers who are:</p>
            <ul>
              <li>
                <strong>Enthusiastic drivers.</strong> We need proactive people that can fully own projects and get them
                done, and know to get help when needed. This is what being a{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/blog/what-is-a-product-engineer">
                  product engineer
                </a>{' '}
                is all about. &quot;Are we there yet?&quot; is the wrong question.
              </li>
              <li>
                <strong>Optimistic problem solvers.</strong> Things get hard here sometimes – whether it&apos;s scaling,
                shipping complex products, handling a stream of support requests, or trying to ship something that
                touches multiple teams. We need people who won&apos;t get disheartened, and will collaborate, iterate,
                and ship their way out of anything.
              </li>
              <li>
                <strong>Grown ups.</strong> We&apos;re an international bunch of weirdos, but one thing unites us:
                everyone is kind, considerate, and professional towards each other.{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/handbook/company/grown-ups">
                  This isn&apos;t about age or experience
                </a>
                , it&apos;s about being low-ego, flexible, and respectful.
              </li>
              <li>
                <strong>Genuine builders.</strong> PostHog is full of people who just love building stuff, people who
                would still be building software even if there wasn&apos;t a paycheck at the end. If this sounds like
                you, we should talk.
              </li>
            </ul>
          </Section>

          <Section id="content-section-3" title="What you'll be doing" activeSection={props.activeSection}>
            <ul>
              <li>
                <strong>Owning products and features from beginning to end.</strong> This means originating ideas based
                on your intuition, talking to users, and understanding our strategy and goals. It means testing MVPs in
                production with real users. It means{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://posthog.com/handbook/engineering/product-engineering"
                >
                  iterating on their feedback
                </a>
                , owning pricing, and ensuring the ongoing success of your work.
              </li>
              <li>
                <strong>Collaborating with design (when necessary).</strong> Product engineers at PostHog are full
                stack, so we expect you to ship and own the basic UX of your work using{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://storybook.dev.posthog.dev/">
                  our design system
                </a>
                . From there, it&apos;s up to you to decide when to{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://posthog.com/handbook/engineering/product-design"
                >
                  collaborate with our design team
                </a>{' '}
                to iterate and polish the experience.
              </li>
              <li>
                <strong>Talking to users.</strong> Good product engineers read feedback from users and iterate quickly.
                Great product engineers have users they&apos;re friendly with, talk with them frequently, bounce ideas
                off them, and iterate with them when they ship new things.
              </li>
              <li>
                <strong>Doing support.</strong> Every week, one person in each engineering team is designated the{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://posthog.com/handbook/engineering/support-hero"
                >
                  Support hero
                </a>
                . Their job is to investigate and resolve issues reported by customers for their product. Giving users
                support from real engineers, and shipping fixes and improvements in real-time, is one of the best ways
                to spark joy in users. This role will also include some{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://posthog.com/handbook/engineering/on-call-rotation"
                >
                  on-call time
                </a>
                , too.
              </li>
              <li>
                <strong>Writing docs.</strong> We have a content team that will collaborate with you on reviewing,
                polishing, and improving your documentation, but the best person to document a new feature is the person
                who built it.
              </li>
            </ul>
          </Section>

          <Section id="content-section-4" title="Requirements" activeSection={props.activeSection}>
            <ul>
              <li>
                You&apos;ve built things agents actually use. More and more of what we ship is used by agents, not
                people, and building for them is genuinely different. We want someone who&apos;s done it and has the
                scars: an API an agent can drive, an MCP server, evals, docs written for a machine. Side projects count.
              </li>
              <li>
                Full-stack experience with{' '}
                <a target="_blank" rel="noopener noreferrer" href="https://posthog.com/handbook/engineering/stack">
                  relevant technologies
                </a>{' '}
                – e.g. Python or similar, React or similar, something to do with big data is a bonus.
              </li>
              <li>
                Experience taking a project from 0 to 1. You might have led a project, been a founder previously, or
                built an impressive side project.
              </li>
              <li>
                Strong writing skills.{' '}
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href="https://posthog.com/handbook/company/culture#we-write-everything-down"
                >
                  We document everything
                </a>
                , most of it publicly. The ability to communicate your ideas and make persuasive arguments is essential.
              </li>
            </ul>
          </Section>

          <Section id="content-section-5" title="Nice to have" activeSection={props.activeSection}>
            <ul>
              <li>Have worked at a high-growth SaaS company before.</li>
              <li>Extensive knowledge of Django and/or TypeScript-based React.</li>
              <li>Experience building AI-native products, or integrating AI into existing software.</li>
            </ul>
            <p>
              <em>
                We are committed to ensuring a fair and accessible interview process. If you need any accommodations or
                adjustments, please let us know.
              </em>
            </p>
          </Section>
        </div>
      </article>
    </Prose>
  )
}
