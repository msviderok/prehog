import { HAT_INDEX } from '@/lib/constants'
import type { AssetElement } from '../../-components/scene-geometry'
import { TOWER, towerTop, type CutName } from './cuts'
import { stand } from './layout'
import type { Choice, Line, Site, Spot } from './site'

/* Every fact in here is from the application itself, see `../-PosthogJobApplication.tsx`. */

export type Way = 'build' | 'crew' | 'inspect' | 'proof' | 'ride'
type Crew = 'gate' | 'dig' | 'truck' | 'office'
type Answer = { ask: string; text: string; proof?: string; gap?: boolean }

export const ANSWERS: Record<Crew, Answer[]> = {
  gate: [
    {
      ask: 'In the open?',
      text: '94 commits by hand, then AI. One Git tag marks the line.',
      proof: 'handcrafted-checkpoint',
    },
    { ask: 'How weird?', text: "You're a hedgehog on a building site, and all of this is CSS. No canvas." },
    {
      ask: 'Whose idea?',
      text: "Mine. Three libraries didn't exist for Solid, so I ported them.",
      proof: 'base-ui-solid, shadcn-to-solid, convex-solidjs',
    },
    {
      ask: 'Aim high?',
      text: 'Video calls on an engine I wrote myself. For a job application.',
      proof: '460 lines, createRtcState.ts',
    },
    {
      ask: 'How fast?',
      text: 'This stretch is a two-week sprint. The starting line is in Git, so you can hold me to it.',
    },
  ],
  dig: [
    { ask: 'Worst bug?', text: 'No camera in Firefox. A shadow that ate frames. Fixed both.', proof: '75a8f91' },
    {
      ask: 'Who pays you?',
      text: "For this? Nobody. Seven months of nights and weekends. I'd be building something anyway.",
    },
    {
      ask: 'All yours?',
      text: 'Sign-in, multiplayer, calls: all mine. So is every bug.',
      proof: 'convex/clerk.ts, convex/gameState.ts',
    },
    {
      ask: 'Design too?',
      text: 'It has its own design system, and a script that scolds me.',
      proof: 'DESIGN.md, verify:ds',
    },
  ],
  truck: [
    { ask: 'Zero to one', text: "You're standing in it. Chat, calls and rooms, from nothing." },
    { ask: 'For agents', text: 'Empty. A chatbot and an MCP server: planned, not built.', gap: true },
    { ask: 'Full-stack', text: 'TypeScript from button to database: Solid, TanStack, Convex.' },
  ],
  office: [
    { ask: 'Any gaps?', text: "Nothing for agents yet, and I've never owned pricing. Better you hear it from me." },
    { ask: 'Extras?', text: 'I moved component libraries from React to Solid, so I know both from the inside.' },
  ],
}

export const WAYS: Record<Way, { name: string; about: string }> = {
  build: { name: 'Build it', about: 'Every hog you ask adds a floor to the tower.' },
  crew: { name: 'Ask the crew', about: 'You ask, the hogs answer.' },
  inspect: { name: 'Inspect it', about: "You're the inspector. The gatekeeper has something for you." },
  proof: { name: 'Bring proof', about: 'Every hog wants a crate from the pile. The right one.' },
  ride: { name: 'Take the ride', about: 'The forklift is waiting by the gate.' },
}

const FACTS = [
  '114 pictures, all placed by hand.',
  '460 lines of WebRTC, from scratch.',
  '13,763 lines by hand, before the first one with AI.',
  '3 libraries moved to Solid on the way.',
  '7 months of nights and weekends.',
]
const LINEAR = (t: number) => t
const CONE_HAT = HAT_INDEX.cone
const CRATES = ['94 commits', '3 libraries', '460 lines', 'Empty one']
const CREW_MARKERS = ['encounter-gate', 'encounter-dig', 'encounter-office']

/** The truck, in scene px: the left end where it stands today, its scale, and where the player rides on it. */
const TRUCK = { left: 2800 - (1476 * 0.44) / 2, foot: 756, scale: 0.44, fork: 1240 * 0.44, marker: { x: 2550, y: 852 } }
const LANE = 122
const TOWER_LEFT = 1990
const TOWER_FOOT = 722
const MARKERS: Record<Crew | 'meeting' | 'crane', { x: number; y: number }> = {
  gate: { x: 572, y: 838 },
  dig: { x: 1526, y: 866 },
  truck: TRUCK.marker,
  office: { x: 3352, y: 900 },
  meeting: { x: 3170, y: 832 },
  crane: { x: 2420, y: 958 },
}
const PIECE: Record<Crew, string> = { gate: 'waver', dig: 'driller', truck: 'truck', office: 'foreman' }

/** What is left to ask. When everything is asked it starts over, without repeating the last one right away. */
export function remaining<T>(all: readonly T[], left: readonly T[] | undefined, last: T | undefined): readonly T[] {
  if (!left) return all
  return left.length ? left : all.filter((one) => one !== last)
}

export function createStory(site: Site) {
  type State = {
    left: Partial<Record<Crew, readonly Answer[]>>
    last: Partial<Record<Crew, Answer>>
    built: Crew[]
    report: Partial<Record<Crew, boolean>>
    closer: Partial<Record<Crew, boolean>>
    done: Partial<Record<Crew, boolean>>
    crates: string[]
    hat?: boolean
    signed?: boolean
    coned?: boolean
    rode?: boolean
    truck: { dx: number; dy: number; turn: number; lift: number }
    dug: number
    fact: number
    factCrate?: string
    over?: boolean
  }
  const blank = (): State => ({
    left: {},
    last: {},
    built: [],
    report: {},
    closer: {},
    done: {},
    crates: [...CRATES],
    truck: { dx: 0, dy: 0, turn: 0, lift: 0 },
    dug: 0,
    fact: 0,
  })
  let state = blank()

  const say = (text: string, choices: Choice[] = [], more: Partial<Line> = {}): Line => ({ text, choices, ...more })
  const key = (key: Choice['key'], label: string, run: Choice['run']): Choice => ({ key, label, run })
  const onPaper = (spot: Spot, label = 'Show me') => key('E', label, () => site.paper(spot))

  /** Two questions at a time, or one next to another choice. */
  function questions(who: Crew, then: (answer: Answer) => Line, count = 2): Choice[] {
    const left = (state.left[who] = remaining(ANSWERS[who], state.left[who], state.last[who]))
    return left.slice(0, count).map((answer, index) =>
      key(index ? '2' : '1', answer.ask, () => {
        state.left[who] = left.filter((other) => other !== answer)
        state.last[who] = answer
        return then(answer)
      }),
    )
  }
  function piece(id: string, cut: CutName, x: number, foot: number, scale: number, spot?: Spot): AssetElement {
    const { obstacle: _, ...rest } = stand(id, cut, x, foot, scale)
    return spot ? { ...rest, behaviour: `cut:${cut}@${spot}` } : rest
  }
  function dropCones(who: Crew) {
    const { x, y } = who === 'truck' ? truckMarker() : MARKERS[who]
    site.add(piece('cone', 'cone', x - 92, y + 6, 0.62))
    site.add(piece('cone', 'cone', x + 96, y + 2, 0.62), { delay: 110 })
  }
  /** Everybody on the site, the closest first. */
  function wave(from: number, height: number) {
    for (const [id, x] of [
      ['waver', 392],
      ['plank_hog', 330],
      ['sign', 1230],
      ['driller', 1690],
      ['truck', 2800],
      ['meeting', 3226],
      ['foreman', 3624],
    ] as const)
      site.hop(id, height, Math.abs(x - from) * 0.35)
  }

  /* ---------- Ask the crew ---------- */
  function crewTalk(who: Crew, line: string, extra: Choice[] = []): Line {
    const count = extra.length ? 1 : 2
    const answer = (found: Answer): Line => {
      if (found.gap && !state.coned) {
        state.coned = true
        dropCones(who)
        site.shake()
      }
      return say(found.text, [...extra, ...questions(who, answer, count)], { proof: found.proof })
    }
    return say(line, [...extra, ...questions(who, answer, count)])
  }

  /* ---------- Build it ---------- */
  function builder(who: Crew, line: string, again: string): Line {
    const up = state.built.includes(who)
    const answer = (found: Answer): Line =>
      say(found.text, up ? questions(who, answer) : [key('E', 'Put it on the tower', () => raise(who))], {
        proof: found.proof,
      })
    return say(up ? again : line, questions(who, answer))
  }
  function raise(who: Crew) {
    if (state.built.includes(who)) return
    state.built.push(who)
    return site.scene(async () => {
      site.look(TOWER_LEFT + (TOWER.width * TOWER.scale) / 2, 750)
      await site.wait(700)
      const fork = site.bodies.get('truck')?.querySelector<HTMLElement>('.site-fork')
      if (fork) fork.style.transform = 'translateY(-64px)'
      site.setStoreys(state.built.length)
      const tower = site.bodies.get('tower')
      site.fall(tower?.querySelector(`[data-storey="${state.built.length - 1}"]`), 760)
      site.fall(tower?.querySelector('[data-storey="cap"]'), 760)
      await site.wait(380)
      site.shake(300, 8)
      site.hop('driller', 16)
      site.hop('waver', 16, 60)
      if (state.built.length === 3) {
        await site.wait(420)
        site.show('ladder')
        site.fall(site.bodies.get('ladder'), 760)
        await site.wait(380)
        site.shake(200, 5)
      }
      await site.wait(620)
      if (fork) fork.style.transform = ''
      site.look(undefined, 650)
      await site.wait(660)
    })
  }
  /** Up the ladder. From the top there is one thing left to say. */
  async function toTheTop() {
    const middle = TOWER_LEFT + (TOWER.width * TOWER.scale) / 2
    const top = towerTop(site.storeys()) + 8
    const z = TOWER_FOOT + 4
    await site.scene(
      async () => {
        site.look(middle, 900)
        await site.wait(900)
        site.put(TOWER_LEFT - 60, 716, { z })
        site.face(1)
        site.setAction('walk')
        await site.glide(
          1100,
          (t) => site.put(TOWER_LEFT - 60 + 80 * t, 716 + (TOWER_FOOT - 716) * t, { up: top * t, z }),
          LINEAR,
        )
        await site.glide(380, (t) =>
          site.put(TOWER_LEFT + 20 + (middle - TOWER_LEFT - 20) * t, TOWER_FOOT, { up: top, z }),
        )
        site.setAction('idle')
        site.look(undefined, 1)
        await site.wait(60)
      },
      { stay: true },
    )
    site.act('cheer')
    site.hold('tower', {
      head: 'The top floor is empty',
      text: "That's everything I could build alone. The next floor takes a team.",
      choices: [onPaper('tower', 'Read the paper'), key('Q', 'Climb down', () => climbDown(middle, top))],
    })
  }
  function climbDown(from: number, top: number) {
    return site.scene(async () => {
      await site.glide(420, (t) => site.put(from - 190 * t, TOWER_FOOT + 60 * t, { up: top * (1 - t * t) }), LINEAR)
      site.shake(180, 5)
      await site.wait(200)
    })
  }

  /* ---------- Inspect it ---------- */
  function claim(who: 'gate' | 'dig' | 'truck', line: string, closer: string): Line {
    const verdict = (ok: boolean) => () => {
      state.report[who] = ok
      if (ok) site.hop(PIECE[who], 40)
      else {
        dropCones(who)
        site.shake(220, 5)
      }
      const good = {
        gate: 'Told you! I sleep very well.',
        dig: 'BRRRT! That means thank you.',
        truck: 'Phew. I mean, of course it does.',
      }
      const bad = {
        gate: 'Fair. Cones up, I will get to it.',
        dig: 'Cones around a hole. Can not argue with that.',
        truck: "Good eye. That's the one that's still open.",
      }
      return say((ok ? good : bad)[who])
    }
    const known = state.report[who]
    if (known !== undefined)
      return say(known ? 'You already approved me. No take-backs!' : "I know, I know. I'm working on it.", [
        key('Q', 'Check again', () => void delete state.report[who]),
      ])
    if (state.closer[who])
      return say(closer, [key('1', 'Holds up', verdict(true)), key('2', 'Needs work', verdict(false))])
    return say(line, [
      key('E', 'Look closer', () =>
        site.scene(async () => {
          state.closer[who] = true
          site.face(who === 'gate' ? -1 : 1)
          site.act('magnify')
          await site.wait(1500)
        }),
      ),
    ])
  }

  /* ---------- Bring proof ---------- */
  function order(who: Crew, wanted: string, line: string, thanks: string): Line {
    if (state.done[who])
      return say(
        {
          gate: 'All checked. Go on in!',
          dig: 'BRRRT! Still impressed.',
          truck: 'That one rides up front with me.',
          office: "Still empty. I'm watching it.",
        }[who],
      )
    const carried = site.carried()
    if (!carried) return say(line)
    return say(line, [
      key('E', `Hand over “${carried}”`, () => {
        if (carried !== wanted) return say('Nice crate, wrong hog. Somebody else is waiting for that one.')
        state.done[who] = true
        site.setCarried(undefined)
        const { x, y } = MARKERS[who]
        site.add(piece('crate', 'crate', x + (who === 'office' ? -205 : 165), y - 34, 0.6, who), {
          height: 60,
          tag: carried,
        })
        site.hop(PIECE[who], 40, 160)
        return say(thanks)
      }),
    ])
  }

  /* ---------- Take the ride ---------- */
  const truckLeft = () => TRUCK.left + state.truck.dx
  const truckFoot = () => TRUCK.foot + state.truck.dy
  /** It stopped right in front of the hole. */
  const atTheDig = () => truckLeft() < MARKERS.dig.x + 90 && truckLeft() + 680 > MARKERS.dig.x - 90
  const truckMarker = () =>
    state.rode ? { x: truckLeft() + (atTheDig() ? 610 : 330), y: truckFoot() + 62 } : TRUCK.marker
  const parkTruck = () => {
    site.shift('truck', { dx: state.truck.dx, dy: state.truck.dy })
    const body = site.bodies.get('truck')
    if (body) body.style.transform = ''
  }
  const seat = () => ({ up: state.truck.lift + 28, z: truckFoot() + 2 })
  const sit = () => site.put(truckLeft() + TRUCK.fork, truckFoot(), seat())
  function drive(left: number, from: number) {
    const before = truckLeft()
    state.truck.dx = left - TRUCK.left
    state.truck.turn += ((left - before) / (98 * TRUCK.scale)) * 57.3
    const body = site.bodies.get('truck')
    if (!body) return
    body.style.transform = `translateX(${left - from}px)`
    for (const wheel of body.querySelectorAll<HTMLElement>('.site-wheel > i'))
      wheel.style.rotate = `${state.truck.turn}deg`
  }
  function lift(px: number, ms: number, riding: boolean) {
    const from = state.truck.lift
    const fork = site.bodies.get('truck')?.querySelector<HTMLElement>('.site-fork')
    return site.glide(ms, (t) => {
      state.truck.lift = from + (px - from) * t
      if (fork) fork.style.transform = `translateY(${-state.truck.lift}px)`
      if (riding) sit()
    })
  }
  const STOPS: { left: number; who: Crew; lit?: Spot; text: string }[] = [
    { left: 600, who: 'gate', text: 'Site rules first: your values. I work in the open, and you can check it in Git.' },
    {
      left: 1690 - 470,
      who: 'dig',
      text: 'Seven months of drilling. The worst bugs are down there, and they stay there.',
    },
    {
      left: 1990 - 620,
      who: 'truck',
      lit: 'tower',
      text: 'Zero to one and full-stack are up. The cone is for agents: planned, not built.',
    },
    { left: 3624 - 960, who: 'office', text: "End of the line. I've got it all on paper, if you want it." },
  ]
  function rideOn(index: number): Promise<void> {
    const stop = STOPS[index]!
    const last = index === STOPS.length - 1
    return site
      .scene(
        async () => {
          const from = truckLeft()
          const body = site.bodies.get('truck')
          if (body) body.dataset.life = 'drive'
          await site.glide(Math.max(300, Math.abs(stop.left - from) * 2.1), (t) => {
            drive(from + (stop.left - from) * t, from)
            sit()
          })
          if (body) body.dataset.life = 'motor'
          parkTruck()
          sit()
        },
        { stay: true },
      )
      .then(() => {
        let timer: ReturnType<typeof setTimeout> | undefined
        const go = () => {
          clearTimeout(timer)
          return rideOn(index + 1)
        }
        const off = () => {
          clearTimeout(timer)
          return hopOff()
        }
        site.hold(
          stop.who,
          say(
            stop.text,
            last
              ? [onPaper(stop.who), key('Q', 'Look around on foot', off)]
              : [key('E', 'Next stop', go), key('Q', 'Hop off', off)],
            {
              // Nobody has to press anything. With less motion it waits instead.
              onReady: () => {
                clearTimeout(timer)
                if (!last && !site.reduced()) timer = site.later(go, 1600 + stop.text.length * 34)
              },
            },
          ),
          ...(stop.lit ? [stop.lit] : []),
        )
      })
  }
  async function ride() {
    site.show(...CREW_MARKERS)
    await site.scene(
      async () => {
        const { x, y } = site.me()
        const to = { x: truckLeft() + TRUCK.fork, y: truckFoot() }
        site.face(1)
        site.setAction('jump-midair')
        await site.glide(
          420,
          (t) =>
            site.put(x + (to.x - x) * t, y + (to.y - y) * t, { up: 28 * t + Math.sin(Math.PI * t) * 50, z: to.y + 2 }),
          LINEAR,
        )
        site.setAction('idle')
        await lift(46, 500, true)
      },
      { stay: true },
    )
    await rideOn(0)
  }
  function hopOff() {
    return site.scene(async () => {
      const { x, y } = site.me()
      const { up } = seat()
      const foot = y + 62
      site.setAction('jump-midair')
      await site.glide(
        420,
        (t) => site.put(x + 40 * t, y + (foot - y) * t, { up: up * (1 - t) + Math.sin(Math.PI * t) * 40 }),
        LINEAR,
      )
      site.setAction('idle')
      await lift(0, 300, false)
      state.rode = true
      const marker = truckMarker()
      site.shift('encounter-truck', { dx: marker.x - TRUCK.marker.x, dy: marker.y - TRUCK.marker.y })
      // Otherwise nobody gets to the driller anymore.
      if (atTheDig()) site.shift('encounter-dig', { dy: truckFoot() + 62 - MARKERS.dig.y })
    })
  }

  /* ---------- the others ---------- */
  function endMeeting(): Line {
    state.over = true
    site.hop('meeting', 40)
    site.add(piece('crate', 'crate', 3104, 738, 0.6, 'meeting'), { delay: 240 })
    site.later(() => site.shake(220, 6), 620)
    return say("Good point. Meeting's over.")
  }
  /** The site comes down and builds itself again, month by month. */
  function timeLapse() {
    return site.scene(async () => {
      const box = site.elements()
      if (!box) return
      const center = window.innerWidth / 2
      const away = (part: Element) => {
        const { left, width } = part.getBoundingClientRect()
        return Math.abs(left + width / 2 - center)
      }
      const parts = [...box.querySelectorAll<HTMLElement>(':scope > .asset[data-layout-element]')]
        .filter((part) => !['background', 'town', 'sign'].includes(part.dataset.layoutElement!))
        .map((part) => [away(part), part] as const)
        .sort((a, b) => a[0] - b[0])
        .map(([, part]) => part)
      for (const part of parts) part.dataset.siteGone = ''
      site.shake(300, 8)
      site.setWords(['MONTH 0'])
      await site.wait(900)
      const each = Math.ceil(parts.length / 7)
      for (let month = 1; month <= 7; month++) {
        site.setWords([`MONTH ${month}`])
        parts.slice((month - 1) * each, month * each).forEach((part, index) => {
          delete part.dataset.siteGone
          site.fall(part.querySelector('.site-body'), 520, index * 45)
        })
        await site.wait(720)
      }
      site.setWords(['7 MONTHS'])
      await site.wait(500)
      site.setWords(['THIS WAY'])
    })
  }
  /** Two at a time, so there is room for them over the head on a phone too. */
  function pickWay(page = 0): Line {
    const others = (Object.keys(WAYS) as Way[]).filter((way) => way !== site.way())
    return say(`Now: ${WAYS[site.way()].name}. Or how about this?`, [
      ...others.slice(page * 2, page * 2 + 2).map((way, index) =>
        key(index ? '2' : '1', WAYS[way].name, () => {
          site.restart(way)
          return say(`${WAYS[way].name}, then! ${WAYS[way].about}`)
        }),
      ),
      key('3', 'More', () => pickWay(1 - page)),
    ])
  }

  const everywhere: Partial<Record<Spot, () => Line>> = {
    sign: () =>
      say("There's more than one way.", [
        key('1', 'Which ones?', () => pickWay()),
        key('2', 'Time-lapse', () =>
          say('It took seven months. Want to see it in seven seconds?', [key('E', 'Play it back', timeLapse)]),
        ),
      ]),
    plot: () => ({ head: 'Keep out: agents', text: 'A chatbot and an MCP server go here. Planned, not built yet.' }),
    spot: () => ({
      head: state.dug ? `${state.dug} down, ${(13763 - state.dug).toLocaleString('en')} to go` : 'Dig here',
      text: '13,763 lines were written by hand. This is where they came from.',
      choices: [
        key('E', 'Dig', () => {
          state.dug++
          const body = site.bodies.get('dig-spot')
          if (body) body.style.scale = String(Math.min(2, 1.07 ** state.dug))
          site.shake(320, 8)
          site.hop('dig-spot', 14)
        }),
      ],
    }),
    crane: () => ({
      head: state.fact ? FACTS[(state.fact - 1) % FACTS.length] : 'Pull the lever',
      text: state.fact ? 'There are more up there.' : 'Every crate up there has a fact in it.',
      choices: [
        key('E', 'Pull', () => {
          if (state.factCrate) site.take(state.factCrate)
          state.fact++
          state.factCrate = site.add(
            piece('crate', 'crate', MARKERS.crane.x - 170, MARKERS.crane.y - 30, 0.62, 'crane'),
            { height: 620 },
          )
          site.later(() => site.shake(260, 7), 380)
        }),
      ],
    }),
    meeting: () =>
      state.over
        ? say('No meetings, one crate shipped. I should do this more often.')
        : say("Can't talk. I'm in a meeting.", [
            key('1', 'About what?', () =>
              say('About having fewer meetings.', [key('1', 'Nothing ships in one', endMeeting)]),
            ),
            key('2', 'Nothing ships in one', endMeeting),
          ]),
  }

  const ways: Record<Way, Partial<Record<Spot, () => Line>>> = {
    build: {
      gate: () =>
        builder(
          'gate',
          "See that tower? It's my application, and it's mostly air. Ask the crew, and it grows.",
          'One floor up! Your values hold it. What else?',
        ),
      dig: () =>
        builder(
          'dig',
          "BRRRT! Sorry. I drill until it gives. Ask me something, and I'll put it on the tower.",
          'That floor is mine. Go on, ask me more.',
        ),
      truck: () =>
        builder(
          'truck',
          'Must-haves, coming up! One crate is empty, so that floor gets a cone.',
          "It's up there, cone and all. Want another crate opened?",
        ),
      office: () => {
        const missing = 3 - state.built.length
        if (missing) {
          const floors = missing === 1 ? 'One more floor' : `${missing === 2 ? 'Two' : 'Three'} more floors`
          return say(
            `Not high enough yet. ${floors}, then we talk.`,
            questions('office', (answer) => say(answer.text)),
          )
        }
        const up = () => key('E', 'Climb up', toTheTop)
        return say("That's as high as it goes without you. Come up and see.", [
          up(),
          ...questions('office', (answer) => say(answer.text, [up()]), 1),
        ])
      },
    },
    crew: {
      gate: () =>
        crewTalk(
          'gate',
          "Mind your head, it's not finished! This is my job application. The site rules are your values.",
        ),
      dig: () => crewTalk('dig', 'BRRRT! Sorry. This is how I work: I drill until it gives. What do you want to know?'),
      truck: () => crewTalk('truck', 'Beep, beep! Your must-haves. One of these crates is empty.'),
      office: () =>
        crewTalk('office', "I keep the list, so I can't cheat. One empty crate, the rest holds. Want it on paper?", [
          onPaper('office'),
        ]),
    },
    inspect: {
      gate: () =>
        state.hat
          ? claim(
              'gate',
              'I say my work is open. 94 commits by hand, then AI, with one Git tag in between.',
              'The tag is handcrafted-checkpoint. 13,763 lines came before it. Compare away.',
            )
          : say(
              'Oh no, the inspector! Check three of us, then report to the foreman. We ran out of hard hats, so you get the party one.',
              [
                key('E', 'Put it on', () => {
                  state.hat = true
                  site.setHat(CONE_HAT)
                  site.act('wave')
                }),
              ],
            ),
      dig: () =>
        claim(
          'dig',
          'I say nothing stops me. The worst bugs are buried under this hole.',
          'Firefox without a camera, a library that loaded twice, a shadow that ate frames. All fixed.',
        ),
      truck: () =>
        claim(
          'truck',
          "I say all the must-haves are on this truck. Don't look too closely.",
          'Okay, one is empty. Chatbot and MCP server: planned, not built.',
        ),
      office: () => {
        const left = 3 - Object.keys(state.report).length
        if (left)
          return say(
            `${['', 'One thing', 'Two things', 'Three things'][left]} left to check. I'll wait. I have a clipboard.`,
          )
        if (state.signed) return say('Signed. Want the whole thing on paper?', [onPaper('office')])
        const { gate, dig, truck } = state.report
        const line = truck
          ? 'You let the empty crate through? I would have put cones there. Sign it anyway?'
          : gate && dig
            ? 'Two hold up, the must-haves need work. My list says exactly the same.'
            : 'Cones everywhere! The empty crate, fair. The rest I would like to argue about.'
        return say(line, [
          key('E', 'Sign it', () => {
            state.signed = true
            site.shake(200, 4)
            wave(MARKERS.office.x, 46)
          }),
        ])
      },
    },
    proof: {
      pile: () => {
        const carried = site.carried()
        if (carried)
          return {
            head: carried,
            text: 'Take it to whoever asks for it.',
            choices: [
              key('E', 'Put it back', () => {
                state.crates.push(carried)
                site.setCarried(undefined)
              }),
            ],
          }
        if (!state.crates.length) return { head: 'All gone', text: 'Every crate is with somebody who needed it.' }
        const keys = ['1', '2', '3', '4'] as const
        return {
          head: 'Proof. Handle with care.',
          text: 'Take one to whoever asks for it.',
          choices: state.crates.map((crate, index) =>
            key(keys[index]!, crate, () => {
              state.crates = state.crates.filter((other) => other !== crate)
              site.setCarried(crate)
            }),
          ),
        }
      },
      gate: () =>
        order(
          'gate',
          '94 commits',
          'It says I work in the open. Nobody gets past me without proof.',
          "94 commits by hand, and a tag where AI joined in. That'll do.",
        ),
      dig: () =>
        order(
          'dig',
          '3 libraries',
          "BRRRT! It says nothing stops me. What did I do when a library didn't exist?",
          'Ported three of them instead of waiting. Stubborn. I like it.',
        ),
      truck: () =>
        order(
          'truck',
          '460 lines',
          'It says I can go from zero to one. What did I build out of nothing?',
          '460 lines, and people can call each other in here. From nothing.',
        ),
      office: () =>
        Object.keys(state.done).length === 4
          ? say('Everything is where it belongs. Want the paper that goes with it?', [onPaper('office')])
          : order(
              'office',
              'Empty one',
              'And for agents? The list says there should be a crate for that.',
              "Empty. Good. It's planned, not built, and I won't paint the box until it is.",
            ),
    },
    ride: {
      truck: () =>
        state.rode
          ? crewTalk('truck', 'Mind the step! Must-haves are my department, if you have questions.')
          : say('Hop on! The whole site in a minute. Get off whenever you like.', [key('E', 'Hop on', ride)]),
      gate: () => crewTalk('gate', 'Back on foot? The site rules are your values. Pick one.'),
      dig: () => crewTalk('dig', 'BRRRT! Sorry. You wanted to know something?'),
      office: () => crewTalk('office', "I've got it all on paper, if you want it.", [onPaper('office')]),
    },
  }

  return {
    root: (spot: Spot): Line | undefined => (ways[site.way()][spot] ?? everywhere[spot])?.(),
    start(way: Way) {
      state = blank()
      const digSpot = site.bodies.get('dig-spot')
      if (digSpot) digSpot.style.scale = ''
      const truck = site.bodies.get('truck')
      const fork = truck?.querySelector<HTMLElement>('.site-fork')
      if (fork) fork.style.transform = ''
      if (truck) truck.dataset.life = 'motor'
      // The pile only has something to say where somebody asks for it.
      if (way !== 'proof') site.hide('encounter-pile')
      if (way === 'build') {
        site.setStoreys(0)
        // It comes with the last floor. Until then there is nothing to lean on.
        site.hide('ladder')
      }
      if (way !== 'ride') return
      site.hide(...CREW_MARKERS, 'plot', 'plot-cone-1', 'plot-cone-2', 'encounter-plot', 'dig-spot', 'encounter-spot')
      site.setLoaded(false)
      state.truck.dx = 560 - TRUCK.left
      state.truck.dy = LANE
      parkTruck()
      site.shift('encounter-truck', { dx: 1060 - TRUCK.marker.x, dy: 950 - TRUCK.marker.y })
    },
  }
}
