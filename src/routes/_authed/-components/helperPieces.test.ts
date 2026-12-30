import { expect, it } from 'vite-plus/test'
import type { Layout } from '../../../../engine-bridge/layout-types'
import { validateSnapshot } from '../../../../engine-bridge/layout-types'
import { layouts } from '../../../../scripts/layout-seed'
import { HELPER_PIECES, withHelperPieces } from './helperPieces'

const ids = (layout: Layout) => layout.elements.map(({ id }) => id)
const helpers = HELPER_PIECES.map(({ id }) => id)
const old: Layout = { ...layouts.main, elements: layouts.main.elements.filter(({ id }) => !helpers.includes(id)) }

it('puts the helpers into a street that was saved without them', () => {
  const next = withHelperPieces(old)
  expect(ids(next)).toEqual([...ids(old), ...helpers])
  expect(validateSnapshot('main', next)).toBeUndefined()
  expect(ids(old).some((id) => helpers.includes(id))).toBe(false)
  expect(withHelperPieces(old)).toBe(next)
})

it('leaves a layout alone once it has any helper, so moving and removing them sticks', () => {
  const one: Layout = { ...old, elements: [...old.elements, { ...HELPER_PIECES[0]!, x: 1, disabled: true }] }
  expect(withHelperPieces(one)).toBe(one)
  const copy: Layout = {
    ...old,
    elements: [...old.elements, { ...HELPER_PIECES[0]!, id: 'copy', behaviour: 'helper_wardrobe' }],
  }
  expect(withHelperPieces(copy)).toBe(copy)
})

it('has nothing to add elsewhere', () => {
  expect(withHelperPieces(layouts.experience)).toBe(layouts.experience)
  expect(withHelperPieces(layouts.main)).toBe(layouts.main)
})
