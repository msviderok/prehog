export type ImaginationBeatId = 'week-1' | 'month-1' | 'month-6' | 'year-1'

export type ImaginationChoiceKey = '1' | '2'

export type ImaginationTrack = 'ship' | 'craft'

export interface ImaginationChoice {
  id: string
  key: ImaginationChoiceKey
  label: string
  summary: string
  tag: string
  track: ImaginationTrack
  outcomeTitle: string
  outcomeBody: string
}

export interface ImaginationBeat {
  id: ImaginationBeatId
  milestone: string
  subtitle: string
  headline: string
  scenario: string
  choices: [ImaginationChoice, ImaginationChoice]
}

export interface ImaginationRunSummary {
  title: string
  summary: string
}

export const IMAGINATION_TIMELINE: ImaginationBeat[] = [
  {
    id: 'week-1',
    milestone: 'Week 1',
    subtitle: 'First PR before Friday',
    headline: 'Day three: the codebase is huge, and customers are already asking.',
    scenario:
      'You just finished local setup and spotted two real threads: a small customer-reported UX paper cut in an insight flow, and a recurring rough edge in a shared UI primitive.',
    choices: [
      {
        id: 'week-1-customer-fix',
        key: '1',
        label: 'Ship the customer-facing fix today',
        summary: 'Pick up the user issue, open a focused PR, and close the loop directly in the thread.',
        tag: 'Fast feedback',
        track: 'ship',
        outcomeTitle: 'Merged before Thursday standup',
        outcomeBody:
          'Placeholder outcome: shipping a real customer fix in week one builds instant context across the stack and sets a bias toward talking to users early.',
      },
      {
        id: 'week-1-primitive-polish',
        key: '2',
        label: 'Tighten the shared UI primitive first',
        summary: 'Trace the interaction bug to its root component so every team using it gets cleaner behavior.',
        tag: 'System leverage',
        track: 'craft',
        outcomeTitle: 'One fix, a dozen cleaner surfaces',
        outcomeBody:
          'Placeholder outcome: digging into the shared component layer early pays off across multiple products and opens great conversations with other engineers.',
      },
    ],
  },
  {
    id: 'month-1',
    milestone: 'Month 1',
    subtitle: 'Owning a real slice',
    headline: 'Your team is scoping the next big product bet.',
    scenario:
      'There is a clear user pain point, a rough RFC in GitHub, and room to shape both the interaction model and the rollout plan. How do you take the wheel?',
    choices: [
      {
        id: 'month-1-prototype',
        key: '1',
        label: 'Build an interactive prototype behind a flag',
        summary: 'Put something clickable in front of teammates and early customers within a few days.',
        tag: 'Prototype-led',
        track: 'ship',
        outcomeTitle: 'Real clicks beat ten pages of specs',
        outcomeBody:
          'Placeholder outcome: a live feature-flagged prototype surfaces edge cases immediately and turns vague opinions into concrete, fast iteration.',
      },
      {
        id: 'month-1-architecture',
        key: '2',
        label: 'Design the clean state & query contract first',
        summary: 'Map the data boundaries, keyboard flows, and empty/error states before writing UI.',
        tag: 'Foundations-first',
        track: 'craft',
        outcomeTitle: 'Smooth build, zero late rewrites',
        outcomeBody:
          'Placeholder outcome: investing two days in clear contracts keeps the implementation crisp and makes the feature effortless to extend later.',
      },
    ],
  },
  {
    id: 'month-6',
    milestone: 'Month 6',
    subtitle: 'Compounding product impact',
    headline: 'Usage is climbing, and power users want more depth.',
    scenario:
      'Your feature is now part of daily workflows. Telemetry shows where people stall, and support has a list of ambitious requests.',
    choices: [
      {
        id: 'month-6-ambitious-bet',
        key: '1',
        label: 'Launch the bold workflow unlock',
        summary: 'Pair with customers to ship the next major capability that turns occasional users into champions.',
        tag: 'Product velocity',
        track: 'ship',
        outcomeTitle: 'Adoption jumps across power teams',
        outcomeBody:
          'Placeholder outcome: shipping the high-leverage workflow unlocks new use cases and shows up directly in weekly retention and customer love.',
      },
      {
        id: 'month-6-craft-pass',
        key: '2',
        label: 'Run a ruthless speed & craft pass',
        summary: 'Cut interaction latency, sharpen keyboard ergonomics, and eliminate the tiny papercuts.',
        tag: 'Design engineering',
        track: 'craft',
        outcomeTitle: 'The tool people rave about using',
        outcomeBody:
          'Placeholder outcome: sub-100ms interactions and thoughtful details turn a good feature into one users actively look forward to opening.',
      },
    ],
  },
  {
    id: 'year-1',
    milestone: 'Year 1',
    subtitle: 'Raising the bar',
    headline: 'One year in: where do you focus your energy next?',
    scenario:
      'You know the product, the customers, and the pace. Now you can steer a larger arc for the next twelve months.',
    choices: [
      {
        id: 'year-1-new-product',
        key: '1',
        label: 'Help take a 0→1 product idea to GA',
        summary: 'Jump into a fresh problem space, talk to early adopters daily, and ship from scratch.',
        tag: '0→1 builder',
        track: 'ship',
        outcomeTitle: 'From rough idea to flagship workflow',
        outcomeBody:
          'Placeholder outcome: bringing a brand-new product surface from first commit to general availability with high autonomy and direct customer impact.',
      },
      {
        id: 'year-1-platform-craft',
        key: '2',
        label: 'Elevate UI craft & primitives across teams',
        summary: 'Share battle-tested components, motion standards, and patterns that make every team faster.',
        tag: 'Force multiplier',
        track: 'craft',
        outcomeTitle: 'Better defaults for every engineer',
        outcomeBody:
          'Placeholder outcome: raising the quality floor across the entire app so shipping fast and shipping polished stop being a tradeoff.',
      },
    ],
  },
]

export function getImaginationRunSummary(
  picks: Partial<Record<ImaginationBeatId, ImaginationChoice>>,
): ImaginationRunSummary {
  const chosen = Object.values(picks).filter((choice): choice is ImaginationChoice => Boolean(choice))
  const shipCount = chosen.filter((c) => c.track === 'ship').length
  const craftCount = chosen.filter((c) => c.track === 'craft').length

  if (shipCount >= 3) {
    return {
      title: 'Customer-Obsessed Shipper',
      summary:
        'Placeholder summary: You lean into tight user feedback loops, feature-flagged prototypes, and high-velocity 0→1 bets.',
    }
  }

  if (craftCount >= 3) {
    return {
      title: 'Design-Engineering Multiplier',
      summary:
        'Placeholder summary: You compound impact through resilient UI primitives, crisp interaction polish, and thoughtful systems.',
    }
  }

  return {
    title: 'Balanced Product Engineer',
    summary:
      'Placeholder summary: You pair fast, customer-driven shipping with deep frontend craft—moving quickly without leaving rough edges behind.',
  }
}
