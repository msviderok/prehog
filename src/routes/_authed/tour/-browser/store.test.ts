import { expect, it } from 'vite-plus/test'
import { createStageOneSites } from './stageOneSites'
import { useBrowserSession } from './store'

it('repairs stale sessions when the browser is opened again', () => {
  const sites = createStageOneSites()
  const session = useBrowserSession('restore', sites)
  const initial = session.state()
  session.update({ ...initial, activeId: 'missing', nextId: 0 })
  expect(useBrowserSession('restore', sites).state()).toEqual(initial)
})
