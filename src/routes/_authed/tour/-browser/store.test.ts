import { expect, it } from 'vite-plus/test'
import { homeRef } from './sites'
import { createStageOneSites } from './stageOneSites'
import { closeTab, createInitialState } from './state'
import { useBrowserSession } from './store'
import type { BrowserState } from './types'

it('repairs legacy sessions when the stage is opened again', () => {
  const sites = createStageOneSites()
  const home = homeRef(sites)
  const initial = createInitialState(home)
  const legacy = { tabs: initial.tabs, activeId: 'removed', nextId: 1 }
  useBrowserSession('legacy', sites).update(legacy as BrowserState)
  expect(useBrowserSession('legacy', sites).state()).toEqual(initial)
})

it('restores closed history for a stage without affecting other stages', () => {
  const sites = createStageOneSites()
  const home = homeRef(sites)
  const initial = createInitialState(home)
  const state = closeTab(initial, 't1', home)
  useBrowserSession('closed-history', sites).update(state)
  expect(useBrowserSession('closed-history', sites).state()).toEqual(state)
  expect(useBrowserSession('another-stage', sites).state()).toEqual(initial)
})
