/// <reference types="vite/client" />

import { convexTest } from 'convex-test'
import { expect, it } from 'vite-plus/test'
import { layouts, perspective } from '../scripts/layout-seed'
import { api, internal } from './_generated/api'
import { ensureUserExists } from './model/users'
import schema from './schema'

const modules = import.meta.glob(['./**/*.ts', '!./**/*.test.ts'])

async function three() {
  const t = convexTest(schema, modules)
  await t.mutation(internal.layoutPublishing.seedLayouts, { snapshots: { ...layouts, perspective } })
  const id = (name: string) =>
    t.run(async (ctx) => {
      await ensureUserExists(ctx, { clerkUserId: name })
      const user = await ctx.db
        .query('users')
        .withIndex('by_clerkId', (q) => q.eq('externalId', name))
        .unique()
      return user!._id
    })
  const ids = { ada: await id('ada'), bo: await id('bo') }
  await id('eve')
  const as = (subject: string) => t.withIdentity({ subject })
  return { ids, ada: as('ada'), bo: as('bo'), eve: as('eve') }
}

it('starts one chat per person, with a window only where there is a place for it', async () => {
  const { ids, ada } = await three()
  const chatId = await ada.mutation(api.chats.initChat, { userId: ids.bo })
  expect(await ada.query(api.users.floatingPanels, {})).toEqual([])
  expect(await ada.mutation(api.chats.initChat, { userId: ids.bo })).toBe(chatId)
  expect(await ada.query(api.users.usersWithChat, {})).toHaveLength(1)
  await ada.mutation(api.chats.openChat, { userId: ids.bo, x: 20, y: 30 })
  expect(await ada.query(api.users.floatingPanels, {})).toMatchObject([{ type: 'chat', chatId }])
})

it('says when the other one is typing, and only to who is in the chat', async () => {
  const { ids, ada, bo, eve } = await three()
  const chatId = await ada.mutation(api.chats.initChat, { userId: ids.bo })
  await bo.mutation(api.chats.setIsTyping, { chatId, isTyping: true })
  expect(await ada.query(api.chats.isTyping, { chatId, userId: ids.bo })).toBe(true)
  expect(await bo.query(api.chats.isTyping, { chatId, userId: ids.ada })).toBe(false)
  await expect(eve.query(api.chats.isTyping, { chatId, userId: ids.bo })).rejects.toThrow()
})
