import { expect, test } from 'vite-plus/test'
import { withoutHeld } from './held-keys'

const held = { heldKeys: ['A', 'D', 'Shift'], heldCodes: { A: 'KeyA', D: 'KeyD', Shift: 'ShiftLeft' } }

test('a hidden key stays hidden while others are held', () => {
  expect(withoutHeld(held, new Set(['KeyA', 'KeyD']))).toEqual({
    heldKeys: ['Shift'],
    heldCodes: { Shift: 'ShiftLeft' },
  })
})
test('nothing hidden, nothing changed', () => {
  expect(withoutHeld(held, new Set())).toBe(held)
})
