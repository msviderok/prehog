import { expect, it } from 'vite-plus/test'
import { arrangeBoard } from './board'

const door = (encounter: string, x: number) => ({
  kind: 'encounter' as const,
  id: encounter,
  encounter,
  x,
  y: 90,
  trigger: { x1: x, x2: x, y1: 90, y2: 90 },
})

it('puts every scene in a row of its own, below the door that leads there', () => {
  const board = arrangeBoard({
    elements: [door('personal', 80), door('experience', 10), door('pet', 40), door('application', 50)],
  })
  expect(board.main).toEqual({ x: 0, y: 0 })
  expect(board.experience.x).toBe(979)
  const rows = Object.entries(board).sort(([, a], [, b]) => a.y - b.y)
  expect(rows.map(([scene]) => scene)).toEqual(['main', 'experience', 'pet', 'application', 'personal'])
  expect(new Set(rows.map(([, { y }]) => y)).size).toBe(5)
})

it('works without the street', () => {
  expect(new Set(Object.values(arrangeBoard(undefined)).map(({ y }) => y)).size).toBe(5)
})
