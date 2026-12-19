import { expect, it, vi } from 'vite-plus/test'
import { createTypewriter } from './typewriter'
import type { StopId } from './types'
import {
  SCRIPT,
  chipTargets,
  chipsCopy,
  dockFor,
  liveText,
  normalizeVisited,
  scoreEvidenceSegments,
  splitTodo,
  stepsFor,
} from './walkthroughState'

const [values, role, , nice] = SCRIPT.stops
const order = SCRIPT.stops.map((stop) => stop.id)

it('pairs a quote with one following answer', () => {
  const [quote, answer] = values!.lines.slice(1, 3)
  expect(stepsFor([quote!, answer!])).toEqual([{ pair: true, quote, answers: [answer] }])
})

it('pairs a quote with a following answer and gap', () => {
  const [quote, answer, gap] = role!.lines.slice(10, 13)
  expect([quote?.id, answer?.id, gap?.id]).toEqual(['do-1q', 'do-1a', 'do-1g'])
  expect(stepsFor([quote!, answer!, gap!])).toEqual([{ pair: true, quote, answers: [answer, gap] }])
})

it('keeps a hog say line unpaired', () => {
  const line = values!.lines[0]!
  expect(stepsFor([line])).toEqual([{ pair: false, line }])
})

it('groups every stop, the intro, and the outro into the expected number of steps', () => {
  expect(Object.fromEntries(SCRIPT.stops.map((stop) => [stop.id, stepsFor(stop.lines).length]))).toEqual({
    values: 7,
    role: 11,
    requirements: 5,
    nice: 4,
  })
  expect(stepsFor(SCRIPT.intro.lines)).toHaveLength(4)
  expect(stepsFor(SCRIPT.outro.lines)).toHaveLength(2)
})

it('keeps text without a TODO in one segment', () => {
  expect(splitTodo('hello')).toEqual([{ text: 'hello', todo: false }])
})

it('marks a leading TODO and its text in one segment', () => {
  expect(splitTodo('TODO(you): x')).toEqual([{ text: 'TODO(you): x', todo: true }])
})

it('splits at the first TODO', () => {
  expect(splitTodo('a TODO(you): b')).toEqual([
    { text: 'a ', todo: false },
    { text: 'TODO(you): b', todo: true },
  ])
})

it('offers all four stops in script order at the start', () => {
  expect(chipTargets(null, new Set<StopId>(), order)).toEqual(['values', 'role', 'requirements', 'nice'])
})

it('excludes the stop just visited', () => {
  expect(chipTargets('values', new Set<StopId>(['values']), order)).toEqual(['role', 'requirements', 'nice'])
})

it('offers wrap up first after all four stops', () => {
  expect(chipTargets('values', new Set(order), order)[0]).toBe('wrap')
})

it('uses the start, progress, and completion copy', () => {
  expect(chipsCopy(null, 0, 4)).toEqual({
    title: 'Where should we start?',
    sub: "0 of 4 sections visited. Pick any. There's no fixed order.",
  })
  expect(chipsCopy('values', 2, 4)).toEqual({
    title: 'Where next?',
    sub: "2 of 4 sections visited. Pick any. There's no fixed order.",
  })
  expect(chipsCopy('values', 4, 4)).toEqual({
    title: 'Where next?',
    sub: 'Every hog visited. Wrap up for my scorecard, or revisit any stop.',
  })
})

it('docks only the role stop at the top', () => {
  expect(dockFor('stop', 'role')).toBe('top')
  expect(dockFor('stop', 'values')).toBe('bottom')
  expect(dockFor('intro', null)).toBe('bottom')
})

it('announces both speakers and the quote lead', () => {
  const text = liveText(stepsFor(values!.lines)[1]!, values!)
  expect(text).toContain('Do-Not-Cross Hog: Transparency. Everyone')
  expect(text).toContain('Me: I made my own process inspectable.')
})

it('marks each TODO in evidence separately', () => {
  for (const stop of [nice!]) {
    expect(scoreEvidenceSegments(stop.fit.evidence).filter((segment) => segment.todo)).toEqual([
      { text: 'TODO(you)', todo: true },
    ])
  }
  expect(scoreEvidenceSegments('TODO(you) and TODO(you)')).toEqual([
    { text: 'TODO(you)', todo: true },
    { text: ' and ', todo: false },
    { text: 'TODO(you)', todo: true },
  ])
})

it('gives every stop quote a lead and every stop a unique section', () => {
  const quotes = SCRIPT.stops.flatMap((stop) => stop.lines.filter((line) => line.kind === 'quote'))
  expect(quotes.every((quote) => Boolean(quote.lead?.trim()))).toBe(true)
  expect(new Set(SCRIPT.stops.map((stop) => stop.sectionId)).size).toBe(SCRIPT.stops.length)
})

it('types at 90 characters per second and finishes remaining groups in order', () => {
  let tick!: (time: number) => void
  const first = vi.fn()
  const second = vi.fn()
  const done = vi.fn()
  const groups: number[] = []
  const cancel = vi.fn()
  const typer = createTypewriter(
    [
      { length: 100, reveal: first, onGroupDone: () => groups.push(1) },
      { length: 25, reveal: second, onGroupDone: () => groups.push(2) },
    ],
    done,
    {
      request: (callback) => {
        tick = callback
        return 1
      },
      cancel,
    },
  )
  typer.start()
  tick(0)
  expect(first).toHaveBeenLastCalledWith(0)
  tick(1000)
  expect(first).toHaveBeenLastCalledWith(90)
  expect(second).not.toHaveBeenCalled()
  typer.finish()
  expect(first).toHaveBeenLastCalledWith(100)
  expect(second).toHaveBeenLastCalledWith(25)
  expect(groups).toEqual([1, 2])
  expect(done).toHaveBeenCalledOnce()
  expect(cancel).toHaveBeenCalledWith(1)
})

it('keeps all four Me intro lines unpaired, including the quote at step two', () => {
  const lines = SCRIPT.intro.lines.map((line) => ({ ...line, speaker: 'me' as const }))
  const steps = stepsFor(lines)
  expect(steps).toEqual(lines.map((line) => ({ pair: false, line })))
  expect(steps[1]).toMatchObject({ pair: false, line: { kind: 'quote' } })
})

it('merges legacy progress and keeps the tour at four stops', () => {
  expect(normalizeVisited(['who', 'do', 'values'])).toEqual(['role', 'values'])
  expect(order).toEqual(['values', 'role', 'requirements', 'nice'])
})
