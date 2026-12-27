/* Who stands where, what they say, and the ways to play it. Every fact is from application/-walkthrough/script.json. */

const CAST = {
  gate: { job: 'Gatekeeper', me: 'My principles' },
  dig: { job: 'Driller', me: 'My stubbornness' },
  truck: { job: 'Driver', me: 'My experience' },
  office: { job: 'Foreman', me: 'My honesty' },
  plank: { job: 'Carpenter', me: 'My clumsiness' },
  back: { job: 'In a meeting', me: 'My calendar' },
  sign: { job: 'Traffic control', me: 'My focus' },
  flag: { job: 'Signaller', me: 'My enthusiasm' },
}
const nameOf = (who) => CAST[who][settings.names]

/* ---------- where everything stands, for a site 2880px wide ---------- */
/** Stands on the ground at `y`, with its middle at `x`. */
function stand(cut, x, y, s, more = {}) {
  const probe = { kind: 'cut', cut, s, x: 0, y: 0, ...more }
  return { kind: 'cut', cut, s, plane: 'floor', ...more, x: x - (sizeOf(probe).w * s) / 2, y: y - footOf(probe) }
}
const SITE = () => [
  // The gate. Its platform is cut off on the left in the picture, so it stays at the edge.
  { id: 'platform_l', kind: 'cut', cut: 'platform_l', x: 0, y: 357, s: 0.8, plane: 'back', t: 0 },
  { id: 'plank_hog', kind: 'cut', cut: 'plank_hog', x: 214, y: 206, s: 0.8, plane: 'back', t: 0 },
  { id: 'waver', ...stand('waver', 392, 738, 0.9), g: 'gate', spot: 'gate', lead: true, t: 0 },
  { id: 'barrier', ...stand('barrier', 772, 720, 0.38), t: 0 },
  { id: 'gate-marker', kind: 'marker', g: 'gate', x: 572, y: 838, t: 0 },
  { id: 'exit-marker', kind: 'marker', g: 'exit', spot: 'exit', x: 120, y: 906, t: 0 },
  // The dig: on the ground now, with cones that stand around the hole.
  { id: 'driller', ...stand('drill', 1212, 762, 0.5), g: 'dig', spot: 'dig', lead: true, life: 'drill', t: 0.3 },
  { id: 'cone-1', ...stand('cone', 958, 798, 0.62), g: 'dig', loose: true, t: 0.3 },
  { id: 'cone-2', ...stand('cone', 1414, 678, 0.56), g: 'dig', loose: true, t: 0.3 },
  { id: 'dig-marker', kind: 'marker', g: 'dig', x: 1048, y: 866, t: 0.3 },
  // The tower: what is being built. The ladder leans on its left leg, next to the signs.
  { id: 'tower', kind: 'tower', x: 1502, y: 722 - TOWER.full * 1.25, s: 1.25, plane: 'floor', g: 'tower', lead: true, t: 0.5 },
  { id: 'ladder', ...stand('ladder', 1500, 738, 1.42), g: 'tower', dz: 1, t: 0.5 },
  // The delivery. The hoist hangs from the beams.
  { id: 'hoist', kind: 'cut', cut: 'hoist', x: 1812, y: 8, s: 0.37, plane: 'back', t: 0.68 },
  { id: 'truck', ...stand('forklift', 2096, 756, 0.44), g: 'truck', spot: 'truck', lead: true, life: 'motor', t: 0.68 },
  { id: 'truck-marker', kind: 'marker', g: 'truck', x: 1840, y: 852, t: 0.68 },
  { id: 'pile', ...stand('pile', 1640, 1062, 0.46), g: 'pile', spot: 'pile', lead: true, t: 0.5 },
  { id: 'pile-marker', kind: 'marker', g: 'pile', x: 1420, y: 962, t: 0.5, hidden: true },
  // Dirt from the dig, so the front of the site is not bare.
  { id: 'dirt-1', ...stand('mound', 700, 1030, 0.86), t: 0.1 },
  { id: 'dirt-2', ...stand('mound', 2110, 1044, 1, { flip: true }), t: 0.8 },
  { id: 'cone-3', ...stand('cone', 1968, 1034, 0.62), loose: true, t: 0.8 },
  // The office. Cut off on the right in the picture, so it stays at that edge.
  { id: 'platform_r', kind: 'cut', cut: 'platform_r', x: 2353, y: 204, s: 0.8, plane: 'back', t: 1 },
  { id: 'foreman', ...stand('foreman', 2664, 838, 0.52), g: 'office', spot: 'office', lead: true, t: 1 },
  { id: 'office-marker', kind: 'marker', g: 'office', x: 2372, y: 888, t: 1 },
]
const piece = (id) => items.find((item) => item.id === id)

/* ---------- what they know ---------- */
const ANSWERS = {
  gate: [
    { ask: 'In the open?', text: '94 commits by hand, then AI. One Git tag marks the line.', proof: 'handcrafted-checkpoint' },
    { ask: 'How weird?', text: "You're a hedgehog in a hard hat, and all of this is CSS. No canvas." },
    { ask: 'Whose idea?', text: "Mine. Three libraries didn't exist for Solid, so I ported them.", proof: 'base-ui-solid, shadcn-to-solid, convex-solidjs' },
    { ask: 'Aim high?', text: 'Video calls on an engine I wrote myself. For a job application.', proof: '460 lines, createRtcState.ts' },
    { ask: 'How fast?', text: 'This stretch is a two-week sprint. The starting line is in Git, so you can hold me to it.' },
  ],
  dig: [
    { ask: 'Worst bug?', text: 'No camera in Firefox. A shadow that ate frames. Fixed both.', proof: '75a8f91' },
    { ask: 'Who pays you?', text: "For this? Nobody. Seven months of nights and weekends. I'd be building something anyway." },
    { ask: 'All yours?', text: 'Sign-in, multiplayer, calls: all mine. So is every bug.', proof: 'convex/clerk.ts, convex/gameState.ts' },
    { ask: 'Design too?', text: 'It has its own design system, and a script that scolds me.', proof: 'DESIGN.md, verify:ds' },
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

const say = (who, text, choices = [], more = {}) => ({ who, text, choices, ...more })
const onPaper = (label = 'Show me') => ['E', label, () => {
  sheet.show()
  return talk.node
}]

/** Two questions at a time, or one next to another choice. When all are asked they start over. */
function questions(who, then, count = 2) {
  const all = ANSWERS[who]
  let left = (state.left[who] ??= [...all])
  if (!left.length) left = state.left[who] = all.filter((answer) => answer !== state.last[who])
  return left.slice(0, count).map((answer, index) => [
    String(index + 1),
    answer.ask,
    () => {
      state.left[who] = left.filter((other) => other !== answer)
      state.last[who] = answer
      return then(answer)
    },
  ])
}

/* ---------- the ways to play it ---------- */
const FULL_TOWER = [{ label: 'Values' }, { label: 'How I work' }, { label: 'Must-haves', cone: true }]
const LEVELS = { gate: FULL_TOWER[0], dig: FULL_TOWER[1], truck: FULL_TOWER[2] }
let state = {}

const crewTalk = (who, line, extra = []) => {
  const count = extra.length ? 1 : 2
  const answer = (found) => {
    if (found.gap && !state.coned) {
      state.coned = true
      dropCones(groups.get(who))
      shake()
    }
    return say(who, found.text, [...extra, ...questions(who, answer, count)], { proof: found.proof })
  }
  return say(who, line, [...extra, ...questions(who, answer, count)])
}

const VARIANTS = {
  build: {
    name: 'Build it',
    what: 'The tower is my application. Every hog you ask adds a floor.',
    start() {
      piece('tower').levels = []
      draw(piece('tower'))
      state.built = []
      // It comes with the last floor. Until then there is nothing to lean on.
      hide(piece('ladder'), true)
    },
    spots: {
      gate: () => builder('gate', "See that tower? It's my application, and it's mostly air. Ask the crew, and it grows.", "One floor up! Your values hold it. What else?"),
      dig: () => builder('dig', "BRRRT! Sorry. I drill until it gives. Ask me something, and I'll put it on the tower.", 'That floor is mine. Go on, ask me more.'),
      truck: () => builder('truck', 'Must-haves, coming up! One crate is empty, so that floor gets a cone.', "It's up there, cone and all. Want another crate opened?"),
      office: () => {
        const missing = 3 - state.built.length
        if (missing) return say('office', `Not high enough yet. ${missing === 1 ? 'One more floor' : `${['', '', 'Two', 'Three'][missing]} more floors`}, then we talk.`, questions('office', (answer) => say('office', answer.text)))
        return say('office', "That's as high as it goes without you. Come up and see.", [['E', 'Climb up', () => toTheTop()], ...questions('office', (answer) => say('office', answer.text, [['E', 'Climb up', () => toTheTop()]]), 1)])
      },
    },
  },
  crew: {
    name: 'Ask the crew',
    what: 'You ask, the hogs answer. The closest to how the street works.',
    spots: {
      gate: () => crewTalk('gate', "Mind your head, it's not finished! This is my job application. The site rules are your values."),
      dig: () => crewTalk('dig', 'BRRRT! Sorry. This is how I work: I drill until it gives. What do you want to know?'),
      truck: () => crewTalk('truck', 'Beep, beep! Your must-haves. One of these crates is empty.'),
      office: () => crewTalk('office', "I keep the list, so I can't cheat. One empty crate, the rest holds. Want it on paper?", [onPaper()]),
    },
  },
  inspect: {
    name: 'Inspection',
    what: "You're the inspector. Approve each hog, or put cones around them.",
    start() {
      state.report = {}
      state.closer = {}
      wear(0)
    },
    spots: {
      gate: () => {
        if (!state.hat)
          return say('gate', "Oh no, the inspector! Three things to check, then tell the foreman if they hold. Here's your hard hat.", [
            ['E', 'Put it on', () => {
              state.hat = true
              wear(1)
              act('wave')
            }],
          ])
        return claim('gate', 'I say my work is open. 94 commits by hand, then AI, with one Git tag in between.', 'The tag is handcrafted-checkpoint. 13,763 lines came before it. Compare away.')
      },
      dig: () => claim('dig', 'I say nothing stops me. The worst bugs are buried under this hole.', 'Firefox without a camera, a library that loaded twice, a shadow that ate frames. All fixed.'),
      truck: () => claim('truck', "I say all the must-haves are on this truck. Don't look too closely.", 'Okay, one is empty. Chatbot and MCP server: planned, not built.'),
      office: () => {
        const left = 3 - Object.keys(state.report).length
        if (left) return say('office', `${['', 'One thing', 'Two things', 'Three things'][left]} left to check. I'll wait. I have a clipboard.`)
        if (state.signed) return say('office', 'Signed. Want the whole thing on paper?', [onPaper()])
        const { gate, dig, truck } = state.report
        const good = [gate, dig].filter((verdict) => verdict === 'ok').length
        const line =
          truck === 'ok'
            ? 'You let the empty crate through? I would have put cones there. Sign it anyway?'
            : good === 2
              ? 'Two hold up, the must-haves need work. My list says exactly the same.'
              : 'Cones everywhere! The empty crate, fair. The rest I would like to argue about.'
        return say('office', line, [
          ['E', 'Sign it', () => {
            state.signed = true
            shake(200, 4)
            wave(xOf(groups.get('office').marker), 46)
          }],
        ])
      },
    },
  },
  proof: {
    name: 'Deliver the proof',
    what: 'Every hog wants one piece of proof. Carry the right crate over.',
    start() {
      state.crates = ['94 commits', '3 libraries', '460 lines', 'Empty one']
      state.done = {}
      piece('pile-marker').hidden = false
      piece('pile-marker').el.hidden = false
    },
    spots: {
      pile: () => {
        if (me.carry) return { head: 'Changed your mind?', text: 'Put it back and take another one.', choices: [['E', 'Put it back', () => putBack()]] }
        if (!state.crates.length) return { head: 'All gone', text: 'Every crate is with somebody who needed it.' }
        return {
          head: 'Proof. Handle with care.',
          text: 'Take one to whoever asks for it.',
          choices: state.crates.map((crate, index) => [String(index + 1), crate, () => {
            state.crates = state.crates.filter((other) => other !== crate)
            carry(crate)
            return null
          }]),
        }
      },
      gate: () => order4('gate', '94 commits', 'It says I work in the open. Nobody gets past me without proof.', "94 commits by hand, and a tag where AI joined in. That'll do."),
      dig: () => order4('dig', '3 libraries', "BRRRT! It says nothing stops me. What did I do when a library didn't exist?", 'Ported three of them instead of waiting. Stubborn. I like it.'),
      truck: () => order4('truck', '460 lines', 'It says I can go from zero to one. What did I build out of nothing?', '460 lines, and people can call each other in here. From nothing.'),
      office: () => {
        if (Object.keys(state.done).length === 4) return say('office', 'Everything is where it belongs. Want the paper that goes with it?', [onPaper()])
        return order4('office', 'Empty one', 'And for agents? The list says there should be a crate for that.', "Empty. Good. It's planned, not built, and I won't paint the box until it is.")
      },
    },
  },
  ride: {
    name: 'The ride',
    what: 'The whole site in a minute, on a forklift. Get off any time.',
    start() {
      const truck = piece('truck')
      state.home = truck.x
      Object.assign(truck, { x: 470 - spread(truck), y: truck.y + 122, load: 'none', lift: 0 })
      draw(truck)
      place(truck)
      const marker = piece('truck-marker')
      state.marker = { x: marker.x, y: marker.y }
      Object.assign(marker, { x: 1020 - spread(marker), y: 944 })
      place(marker)
      for (const id of ['gate-marker', 'dig-marker', 'office-marker']) hide(piece(id), true)
      walls = undefined
    },
    spots: {
      truck: () => (state.rode ? crewTalk('truck', 'Mind the step! Must-haves are my department, if you have questions.') : say('truck', 'Hop on! The whole site in a minute. Get off whenever you like.', [['E', 'Hop on', () => ride()]])),
      gate: () => crewTalk('gate', 'Back on foot? The site rules are your values. Pick one.'),
      dig: () => crewTalk('dig', 'BRRRT! Sorry. You wanted to know something?'),
      office: () => crewTalk('office', "I've got it all on paper, if you want it.", [onPaper()]),
    },
  },
}

const COMMON = { exit: () => ({ hint: ['E', 'Go back', () => goBack()] }) }

function root(group) {
  const variant = VARIANTS[settings.variant]
  const make = variant.spots[group.spot] ?? COMMON[group.spot] ?? IDEAS[group.spot]?.talk
  return make?.(group) ?? null
}
/** What a story can't be told without. If it was removed while arranging, it is put back for this one. */
const CREW = ['waver', 'gate-marker', 'driller', 'dig-marker', 'truck', 'truck-marker', 'foreman', 'office-marker']
const NEEDS = { build: [...CREW, 'tower', 'ladder'], inspect: CREW, proof: [...CREW, 'pile', 'pile-marker'], ride: [...CREW, 'tower', 'ladder'] }
function startVariant() {
  state = { left: {}, last: {} }
  const gone = (NEEDS[settings.variant] ?? []).filter((id) => !piece(id))
  for (const id of gone) {
    const item = { ...SITE().find((one) => one.id === id) }
    items.push(item)
    mount(item)
  }
  if (gone.length) regroup()
  state.putBack = gone.length
  VARIANTS[settings.variant].start?.()
}
function hide(item, hidden) {
  if (!item) return
  item.hidden = hidden
  item.el.hidden = hidden
  walls = undefined
}

/** Something the player does with their whole body. It stops when they walk on. */
function act(action) {
  me.acting = true
  move(action)
  timers.add(setTimeout(() => (me.acting = false), MOVES[action].ms))
}

/* ---------- Build it ---------- */
function builder(who, line, again) {
  const up = state.built.includes(who)
  const answer = (found) =>
    say(who, found.text, up ? questions(who, answer) : [['E', 'Put it on the tower', () => raise(who)]], { proof: found.proof })
  return say(who, up ? again : line, questions(who, answer))
}
function raise(who) {
  state.built.push(who)
  return scene(async () => {
    const tower = piece('tower')
    const truck = piece('truck')
    look(xOf(tower) + (TOWER.width * tower.s) / 2, 750)
    await wait(700)
    const fork = $('.fork', truck.body)
    fork.style.transform = 'translateY(-64px)'
    tower.levels = [...tower.levels, LEVELS[who]]
    draw(tower)
    const parts = [$(`[data-level="${tower.levels.length - 1}"]`, tower.body), $('[data-level="cap"]', tower.body)]
    parts.forEach((part) => fall(part, 760))
    await wait(380)
    shake(300, 8)
    hop(piece('driller'), 16)
    hop(piece('waver'), 16, 60)
    if (state.built.length === 3) {
      await wait(420)
      hide(piece('ladder'), false)
      fall(piece('ladder').body, 760)
      await wait(380)
      shake(200, 5)
    }
    await wait(620)
    fork.style.transform = ''
    look(undefined, 650)
    await wait(660)
  })
}
/** Up the ladder. From the top there is one thing left to say. */
async function toTheTop() {
  const group = groups.get('office')
  const tower = piece('tower')
  const middle = () => xOf(tower) + (TOWER.width / 2) * tower.s
  await scene(async () => {
    look(middle(), 900)
    await wait(300)
    Object.assign(me, { x: xOf(tower) - 60, y: 716, dir: 1 })
    await wait(700)
    await climb(tower)
  })
  me.still = true
  act('cheer')
  talk.show(groups.get('tower') ?? group, {
    head: 'The top floor is empty',
    text: "That's everything I could build alone. The next floor takes a team.",
    speaker: MYSELF,
    lit: [tower, piece('ladder')],
    choices: [onPaper('Read the paper'), ['Q', 'Climb down', () => down(tower)]],
  })
}
async function climb(tower) {
  me.z = footOf(tower) + 3
  const from = me.x
  const y = me.y
  const to = xOf(tower) + (TOWER.width / 2) * tower.s
  const top = towerTop(tower) + 8
  move('walk', 1.4)
  await glide(1100, (t) => {
    me.up = top * t
    me.x = from + (xOf(tower) + 20 - from) * t
    me.y = y + (footOf(tower) - y) * t
  }, (t) => t)
  await glide(380, (t) => (me.x = xOf(tower) + 20 + (to - xOf(tower) - 20) * t))
  move('idle')
}
function down(tower) {
  me.still = false
  return scene(async () => {
    const from = me.up
    const x = me.x
    await glide(420, (t) => {
      me.up = from * (1 - t * t)
      me.x = x - 190 * t
      me.y = footOf(tower) + 60 * t
    }, (t) => t)
    me.up = 0
    me.z = null
    shake(180, 5)
    look(undefined, 500)
    await wait(300)
  })
}

/* ---------- Inspection ---------- */
function claim(who, line, closer) {
  const group = groups.get(who)
  const verdict = (ok) => () => {
    state.report[who] = ok ? 'ok' : 'cones'
    if (ok) hop(lead(group), 40)
    else {
      dropCones(group)
      shake(220, 5)
    }
    return say(who, ok ? { gate: 'Told you! I sleep very well.', dig: 'BRRRT! That means thank you.', truck: "Phew. I mean, of course it does." }[who] : { gate: 'Fair. Cones up, I will get to it.', dig: 'Cones around a hole. Can not argue with that.', truck: "Good eye. That's the one that's still open." }[who])
  }
  const verdicts = [['1', 'Holds up', verdict(true)], ['2', 'Needs work', verdict(false)]]
  if (state.report[who]) return say(who, { ok: 'You already approved me. No take-backs!', cones: "I know, I know. I'm working on it." }[state.report[who]], [['Q', 'Check again', () => void delete state.report[who]]])
  if (state.closer[who]) return say(who, closer, verdicts)
  return say(who, line, [
    ['E', 'Look closer', () => scene(async () => {
      state.closer[who] = true
      me.dir = xOf(group.marker) < whereIs(lead(group)).headX ? 1 : -1
      act('magnify')
      await wait(1500)
    })],
  ])
}

/* ---------- Deliver the proof ---------- */
function putBack() {
  state.crates.push(me.carry)
  carry(null)
}
function order4(who, wanted, line, thanks) {
  const group = groups.get(who)
  if (state.done[who]) return say(who, { gate: 'All checked. Go on in!', dig: 'BRRRT! Still impressed.', truck: 'That one rides up front with me.', office: "Still empty. I'm watching it." }[who])
  if (!me.carry) return say(who, line)
  return say(who, line, [
    ['E', `Hand over “${me.carry}”`, () => {
      if (me.carry !== wanted) return say(who, 'Nice crate, wrong hog. Somebody else is waiting for that one.')
      state.done[who] = true
      const label = me.carry
      carry(null)
      const crate = put({ ...stand('crate', xOf(group.marker) + (who === 'office' ? -205 : 165), group.marker.y - 34, 0.6), loose: true, g: group.id, tag: label })
      crate.body.append(h('b', 'crate-tag', label))
      hop(crate, 60)
      hop(lead(group), 40, 160)
      return say(who, thanks, [], { lit: [lead(group), crate] })
    }],
  ])
}

/* ---------- The ride ---------- */
function rideStops() {
  const front = (x) => x - 560
  return [
    { x: front(1010), who: 'gate', text: 'Site rules first: your values. I work in the open, and you can check it in Git.' },
    { x: front(xOf(piece('driller')) + 90), who: 'dig', text: 'Seven months of drilling. The worst bugs are down there, and they stay there.' },
    { x: front(xOf(piece('tower')) - 60), who: 'truck', speaker: piece('truck'), lit: [piece('tower'), piece('ladder'), piece('truck')], text: 'Zero to one and full-stack are up. The cone is for agents: planned, not built.' },
    { x: front(xOf(piece('foreman')) - 120), who: 'office', text: "End of the line. I've got it all on paper, if you want it.", last: true },
  ]
}
/** The truck and whoever is on it. */
function steerTruck(x) {
  const truck = piece('truck')
  const before = truck.x
  truck.x = x - spread(truck)
  place(truck)
  truck.turn = (truck.turn ?? 0) + ((truck.x - before) / (98 * truck.s)) * 57.3
  for (const wheel of $$('.wheel > i', truck.body)) wheel.style.rotate = `${truck.turn}deg`
  if (me.riding) {
    me.x = xOf(truck) + 1240 * truck.s
    me.y = footOf(truck)
  }
}
function lift(px, ms) {
  const truck = piece('truck')
  const from = truck.lift ?? 0
  return glide(ms, (t) => {
    truck.lift = from + (px - from) * t
    $('.fork', truck.body).style.transform = `translateY(${-truck.lift}px)`
    if (me.riding) me.up = truck.lift + 28
  })
}
async function ride() {
  const truck = piece('truck')
  hide(piece('truck-marker'), true)
  await scene(async () => {
    const x = me.x
    const y = me.y
    me.z = footOf(truck) + 2
    move('jump')
    me.dir = 1
    await glide(420, (t) => {
      me.x = x + (xOf(truck) + 1240 * truck.s - x) * t
      me.y = y + (footOf(truck) - y) * t
      me.up = 28 * t + Math.sin(Math.PI * t) * 50
    }, (t) => t)
    me.riding = true
    move('idle')
    await lift(46, 500)
  })
  me.still = true
  const stops = rideStops()
  for (const stop of stops) {
    const from = xOf(truck)
    const to = clamp(-200, stop.x, settings.width - 640)
    talk.close()
    truck.body.dataset.life = 'drive'
    await glide(Math.max(300, Math.abs(to - from) * 2.1), (t) => steerTruck(from + (to - from) * t))
    truck.body.dataset.life = 'motor'
    if (!me.riding) return
    const group = groups.get(stop.who)
    const speaker = stop.speaker ?? lead(group)
    await new Promise((next) => {
      let timer
      const go = () => {
        clearTimeout(timer)
        next()
        return null
      }
      const off = () => {
        clearTimeout(timer)
        me.riding = false
        next()
        return null
      }
      talk.show(group, say(stop.who, stop.text, stop.last ? [onPaper(), ['Q', 'Look around on foot', off]] : [['E', 'Next stop', go], ['Q', 'Hop off', off]], {
        speaker,
        lit: stop.lit ?? [speaker],
        // Nobody has to press anything. With less motion it waits instead.
        onReady: () => {
          if (stop.last || reduced()) return
          timer = setTimeout(() => (sheet.open ? undefined : go()), 1600 + stop.text.length * 34)
          timers.add(timer)
        },
      }))
    })
    if (!me.riding) break
  }
  await hopOff()
}
async function hopOff() {
  const truck = piece('truck')
  me.riding = false
  me.still = false
  await scene(async () => {
    const x = me.x
    const y = me.y
    const { up } = me
    move('jump')
    await glide(420, (t) => {
      me.x = x + 40 * t
      me.y = y + (Math.min(FLOOR.bottom, y + 62) - y) * t
      me.up = up * (1 - t) + Math.sin(Math.PI * t) * 40
    }, (t) => t)
    me.up = 0
    me.z = null
    move('idle')
    await lift(0, 300)
  })
  state.rode = true
  for (const id of ['gate-marker', 'dig-marker', 'office-marker']) hide(piece(id), false)
  const marker = piece('truck-marker')
  marker.x = xOf(truck) + 330 - spread(marker)
  marker.y = clamp(FLOOR.top, footOf(truck) + 62, FLOOR.bottom)
  hide(marker, false)
  place(marker)
}

/** In the app this is the way back to the street. */
function goBack() {
  return scene(async () => {
    $('#street').dataset.fade = ''
    await linger(320)
    delete $('#street').dataset.fade
    restart()
  })
}

/* ---------- ideas to drop anywhere ---------- */
const marker = (x, y) => ({ kind: 'marker', x, y: clamp(FLOOR.top + 14, y, FLOOR.bottom - 6) })
const FACTS = ['114 pictures, all placed by hand.', '28 sounds in here.', '460 lines of WebRTC, from scratch.', '13,763 lines by hand, before the first one with AI.', '3 libraries moved to Solid on the way.', '7 months of nights and weekends.']
const IDEAS = {
  kick: {
    name: 'Cones to kick', about: 'Walk into them. Somebody puts them back up.', thumb: 'cone',
    make: (x, y) => [stand('cone', x - 96, y - 8, 0.62, { kick: true, loose: true, lead: true }), stand('cone', x, y + 22, 0.62, { kick: true, loose: true }), stand('cone', x + 98, y - 2, 0.62, { kick: true, loose: true })],
  },
  wheel: {
    name: 'Runaway wheel', about: 'Push it and it rolls across the site.', thumb: 'wheel',
    make: (x, y) => [stand('wheel', x, y, 0.52, { rolls: true, loose: true, lead: true })],
  },
  climb: {
    name: 'Climb a scaffold', about: 'Up the ladder, for the view.', thumb: 'scaffold',
    make: (x, y) => [
      { kind: 'tower', base: null, levels: [{ label: 'Nice view' }], s: 1.2, plane: 'floor', lead: true, role: 'tower', x: x - 132, y: y - TOWER.full * 1.2 },
      stand('ladder', x - 128, y + 12, 0.86, { dz: 1, role: 'ladder' }),
      marker(x - 170, y + 70),
    ],
    talk: (group) => ({
      hint: ['E', 'Climb up', () =>
        scene(async () => {
          await walkTo(xOf(group.tower) - 20, footOf(group.tower) + 26)
          await climb(group.tower)
        }).then(() => {
          me.still = true
          talk.show(group, {
            head: 'Nice view', text: 'Seven months of work, from left to right.', speaker: MYSELF, lit: [group.tower, group.ladder],
            choices: [['E', 'Climb down', () => down(group.tower)]],
          })
        }),
      ],
      lit: [group.tower, group.ladder],
    }),
  },
  meeting: {
    name: 'In a meeting', about: 'A hog with its back to you. Until you say the right thing.', thumb: 'back_hog',
    make: (x, y) => [stand('back_hog', x, y, 0.95, { lead: true }), marker(x + 180, y + 62)],
    talk: (group) =>
      group.over
        ? say('back', 'No meetings, one crate shipped. I should do this more often.')
        : say('back', "Can't talk. I'm in a meeting.", [
            ['1', 'About what?', () => say('back', 'About having fewer meetings.', [['1', 'Nothing ships in one', () => endMeeting(group)]])],
            ['2', 'Nothing ships in one', () => endMeeting(group)],
          ]),
  },
  plank: {
    name: 'Swinging plank', about: 'It turns around when you call. Duck.', thumb: 'plank_hog',
    make: (x, y) => [stand('plank_hog', x, y, 0.95, { lead: true }), marker(x + 172, y + 58)],
    talk: (group) =>
      group.hit
        ? say('plank', "Sorry! That's what the hard hat is for.", [['E', 'Behind you!', () => swing(group)]])
        : say('plank', "Mind the plank! I can't see a thing behind it.", [['E', 'Behind you!', () => swing(group)]]),
  },
  stopgo: {
    name: 'Stop and go', about: 'A sign that starts and stops the forklift.', thumb: 'placard',
    make: (x, y) => [stand('placard', x, y, 0.92, { lead: true, words: ['STOP'] }), marker(x + 178, y + 56)],
    talk: (group) =>
      say('sign', group.go ? 'Green! Everything moves. Mind the forklift.' : 'Nothing moves here until I say so.', [
        ['E', group.go ? 'Stop!' : 'Go!', () => {
          group.go = !group.go
          signSays(group, [group.go ? 'GO!' : 'STOP'])
          if (group.go) shuttle(group)
        }],
      ]),
  },
  flag: {
    name: 'Crew jump', about: 'One wave of the flag and everybody hops.', thumb: 'flag',
    make: (x, y) => [stand(null, x, y, 3.1, { kind: 'sprite', sheet: 'flag', lead: true, flip: true }), marker(x - 170, y + 56)],
    talk: (group) =>
      say('flag', 'One wave and the whole crew jumps. Watch.', [
        ['E', 'Wave it', () => {
          const hog = lead(group)
          hog.playing = true
          draw(hog)
          timers.add(setTimeout(() => { hog.playing = false; draw(hog) }, 2400))
          timers.add(setTimeout(() => wave(xOf(hog), 52), 500))
        }],
      ]),
  },
  shovel: {
    name: 'Dig spot', about: 'Every press shakes the ground a little.', thumb: 'mound',
    make: (x, y) => [stand('mound', x, y, 0.9, { lead: true }), marker(x + 10, y + 70)],
    talk: (group) => ({
      head: group.dug ? `${group.dug} down, ${(13763 - group.dug).toLocaleString('en')} to go` : 'Dig here',
      text: '13,763 lines were written by hand. This is where they came from.',
      choices: [['E', 'Dig', () => {
        group.dug = (group.dug ?? 0) + 1
        const mound = lead(group)
        const foot = footOf(mound)
        const middle = mound.x + (sizeOf(mound).w * mound.s) / 2
        mound.s = Math.min(1.9, mound.s * 1.07)
        mound.x = middle - (sizeOf(mound).w * mound.s) / 2
        mound.y = foot - sizeOf(mound).h * mound.s
        draw(mound)
        place(mound)
        shake(320, 8)
        hop(mound, 14)
      }]],
    }),
  },
  crane: {
    name: 'Crane of facts', about: 'Pull the lever, a crate falls down with a fact in it.', thumb: 'hoist',
    make: (x, y) => [
      { kind: 'cut', cut: 'hoist', s: 0.34, plane: 'back', lead: true, x: x - 1463 * 0.17, y: 6 },
      marker(x - 150, y + 60),
    ],
    talk: (group) => ({
      head: group.fact ? FACTS[(group.fact - 1) % FACTS.length] : 'Pull the lever',
      text: group.fact ? 'There are more up there.' : 'Every crate up there has a fact in it.',
      choices: [['E', 'Pull', () => {
        if (group.crate) take(group.crate)
        group.fact = (group.fact ?? 0) + 1
        group.crate = put({ ...stand('crate', xOf(group.marker) + 170, group.marker.y - 30, 0.62), g: group.id, loose: true })
        fall(group.crate.body, 620)
        timers.add(setTimeout(() => shake(260, 7), 380))
      }]],
    }),
  },
  lapse: {
    name: 'Time-lapse', about: 'The site comes down and builds itself again, month by month.', thumb: 'placard',
    make: (x, y) => [stand('placard', x, y, 0.92, { lead: true, words: ['7 MONTHS'] }), marker(x + 178, y + 56)],
    talk: (group) => say('sign', 'This took seven months. Want to see it in seven seconds?', [['E', 'Play it back', () => timeLapse(group)]]),
  },
  coffee: {
    name: 'Coffee table', about: 'A quiet spot for “let’s talk”. Needs your contact link.', thumb: 'table',
    make: (x, y) => [stand('table', x, y, 0.92, { lead: true }), marker(x - 165, y + 48)],
    talk: () => ({ head: 'Coffee break', text: 'This is where we talk about the job.', choices: [['E', 'Say hello', () => ({ head: 'Goes to your contact link', text: 'You still have to pick one: email, calendar or LinkedIn.' })]] }),
  },
  gap: {
    name: 'Plot for agents', about: 'The one real gap, fenced off for everybody to see.', thumb: 'barrier',
    make: (x, y) => [
      stand('barrier', x, y, 0.42, { lead: true }), stand('cone', x - 215, y + 14, 0.6, { loose: true }), stand('cone', x + 212, y + 12, 0.6, { loose: true }),
      marker(x, y + 84),
    ],
    talk: (group) => ({ head: 'Keep out: agents', text: 'A chatbot and an MCP server go here. Planned for this sprint, not built yet.', lit: group.items.filter((item) => item.kind !== 'marker') }),
  },
}

function endMeeting(group) {
  group.over = true
  const hog = lead(group)
  hop(hog, 40)
  const crate = put({ ...stand('crate', xOf(hog) + 100, footOf(hog) - 6, 0.6), g: group.id, loose: true, x: xOf(hog) - 118 })
  fall(crate.body, 700, 240)
  timers.add(setTimeout(() => shake(220, 6), 620))
  return say('back', "Good point. Meeting's over.")
}
function swing(group) {
  return scene(async () => {
    const hog = lead(group)
    hog.flip = !hog.flip
    if (!reduced()) hog.body.animate([{ transform: 'scaleX(-1)' }, { transform: 'scaleX(0.15) translateY(-8px)' }, { transform: 'none' }], { duration: 240, easing: 'ease-in' })
    hog.body.style.scale = hog.flip ? '-1 1' : ''
    await wait(190)
    shake(260, 9)
    me.acting = true
    move('fall', 1.6)
    group.hit = true
    await wait(1900)
    me.acting = false
    move('idle')
  })
}
function signSays(group, words) {
  const hog = lead(group)
  hog.words = words
  draw(hog)
}
async function shuttle(group) {
  const truck = piece('truck')
  if (!truck || group.driving) return
  group.driving = true
  const home = xOf(truck)
  let away = true
  truck.body.dataset.life = 'drive'
  while (group.go) {
    const from = xOf(truck)
    const to = away ? home - 420 : home
    await glide(1900, (t) => steerTruck(from + (to - from) * t))
    walls = undefined
    away = !away
    await wait(250)
  }
  const from = xOf(truck)
  await glide(700, (t) => steerTruck(from + (home - from) * t))
  truck.body.dataset.life = 'motor'
  walls = undefined
  group.driving = false
}
function timeLapse(group) {
  return scene(async () => {
    const middle = camera.x + viewWidth() / 2
    const parts = [...$$('.backdrop > :not(.ground, .town)'), ...items.filter((item) => item.g !== group.id).map((item) => item.el)]
    const off = (part) => Math.abs(part.getBoundingClientRect().left + part.getBoundingClientRect().width / 2 - street.getBoundingClientRect().left - street.getBoundingClientRect().width / 2)
    const sorted = parts.map((part) => [off(part), part]).sort((a, b) => a[0] - b[0]).map(([, part]) => part)
    void middle
    sorted.forEach((part) => (part.style.opacity = 0))
    shake(300, 8)
    signSays(group, ['MONTH 0'])
    await wait(900)
    const each = Math.ceil(sorted.length / 7)
    for (let month = 1; month <= 7; month++) {
      signSays(group, [`MONTH ${month}`])
      for (const [index, part] of sorted.slice((month - 1) * each, month * each).entries()) {
        part.style.opacity = ''
        fall($('.body', part) ?? $('.marker-stage', part) ?? part, 520, index * 45)
      }
      await wait(720)
    }
    signSays(group, ['7 MONTHS'])
    await wait(300)
  })
}
