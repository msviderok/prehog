import { Prose } from '@/components/Prose'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ChevronDownIcon, ClockIcon, MapPinIcon } from 'lucide-solid'
import type { JSX } from 'solid-js'

export function PosthogJobApplication() {
  return (
    <div class="grid h-full w-screen grid-cols-2 overflow-auto">
      <div class="justify-self-center p-4">Content</div>
      <div class="border-l border-border p-4" data-surface="paper">
        <Template />
      </div>
    </div>
  )
}

function Section(props: { id: string; title: string; defaultOpen?: boolean; children: JSX.Element }) {
  return (
    <Collapsible defaultOpen={props.defaultOpen ?? true} class="border-t border-border first:border-t-0">
      <CollapsibleTrigger class="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-2.5 text-left font-heading text-lg font-bold text-foreground transition-colors hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden">
        <span id={props.id}>{props.title}</span>
        <ChevronDownIcon
          aria-hidden="true"
          class="size-5 shrink-0 transition-transform duration-200 group-data-panel-open:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent class="px-2 pt-1 pb-4">{props.children}</CollapsibleContent>
    </Collapsible>
  )
}

function Template() {
  return (
    <Prose class="h-full max-w-none p-4">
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
          <Section id="content-section-0" title="About PostHog">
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

          <Section id="content-section-1" title="Things we care about">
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
                possible upside, and sometimes missing, is better than never trying. We&apos;re optimistic about what&apos;s
                possible and our ability to get there.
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

          <Section id="content-section-2" title="Who we're looking for">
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

          <Section id="content-section-3" title="What you'll be doing">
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

          <Section id="content-section-4" title="Requirements">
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

          <Section id="content-section-5" title="Nice to have">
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
