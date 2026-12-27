import { expect, it } from 'vite-plus/test'
import { metBefore, PLANS, stepAfter, type TourStep } from './introGuide'

it('goes through every stop of a track once, then the phone, then it is done', () => {
  for (const track of ['quick', 'full'] as const) {
    const seen: TourStep[] = []
    for (let step: TourStep = 'experience'; step !== 'done'; step = stepAfter(track, step)) seen.push(step)
    expect(seen).toEqual([...PLANS[track], 'phone'])
  }
})

it('keeps the lights on behind them', () => {
  expect(metBefore('quick', 'experience')).toEqual([])
  expect(metBefore('full', 'application')).toEqual(['experience', 'wardrobe', 'pet'])
  expect(metBefore('quick', 'phone')).toEqual(PLANS.quick)
})
