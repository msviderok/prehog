import type { Id } from '@/convex/dataModel'
import { expect, it } from 'vite-plus/test'
import { createPhone } from './phone'

const chat = (id: string) => ({ app: 'chat', chatId: id as Id<'chats'> }) as const

function ready() {
  const phone = createPhone()
  phone.block(false)
  return phone
}

it('stays in the pocket while something else needs the screen', () => {
  const phone = createPhone()
  expect(phone.open()).toBe(false)
  phone.block(false)
  expect(phone.open()).toBe(true)
  phone.block(true)
  expect(phone.isOpen()).toBe(false)
})

it('comes back where it was left', () => {
  const phone = ready()
  phone.open()
  phone.go({ app: 'chats' })
  phone.go(chat('a'))
  phone.close()
  phone.open()
  expect(phone.route()).toEqual(chat('a'))
  phone.back()
  expect(phone.route()).toEqual({ app: 'chats' })
})

it('goes back one screen at a time and then away', () => {
  const phone = ready()
  phone.open({ app: 'map' })
  phone.back()
  expect([phone.route().app, phone.isOpen()]).toEqual(['home', true])
  phone.back()
  expect(phone.isOpen()).toBe(false)
})

it('asks the screen before it goes back', () => {
  const phone = ready()
  phone.open({ app: 'browser', stage: 'stage1' })
  let pages = 1
  const stop = phone.onBack(() => pages-- > 0)
  phone.back()
  expect(phone.route().app).toBe('browser')
  phone.back()
  expect(phone.route().app).toBe('home')
  phone.go({ app: 'map' })
  pages = 5
  stop()
  phone.back()
  expect(phone.route().app).toBe('home')
})

it('replaces the scan with the site, and never comes back to a scan', () => {
  const phone = ready()
  phone.open({ app: 'scan', stage: 'stage2' })
  phone.go({ app: 'browser', stage: 'stage2' }, { replace: true })
  expect(phone.depth()).toBe(2)
  phone.open({ app: 'scan', stage: 'stage3' })
  phone.close()
  phone.open()
  expect(phone.route().app).toBe('home')
})

it('opens on the call while there is one on the phone', () => {
  const phone = ready()
  phone.open(chat('a'))
  phone.close()
  phone.setOnCall(true)
  phone.open()
  expect(phone.route().app).toBe('call')
  phone.go(chat('a'))
  phone.open({ app: 'call' })
  phone.setCallPlace('classic')
  phone.back()
  phone.close()
  phone.open()
  expect(phone.route()).toEqual(chat('a'))
  phone.setOnCall(false)
  expect([phone.callPlace(), phone.route().app]).toEqual(['phone', 'chat'])
})

it('leaves the call screen when the call ends', () => {
  const phone = ready()
  phone.setOnCall(true)
  phone.open()
  phone.setOnCall(false)
  expect([phone.route().app, phone.isOpen()]).toEqual(['home', true])
})

it('takes the keys while it is out, and for a call on the whole screen', () => {
  const phone = ready()
  expect(phone.hasKeys()).toBe(false)
  phone.setOnCall(true)
  phone.setCallPlace('full')
  expect(phone.hasKeys()).toBe(true)
  phone.setCallPlace('phone')
  expect(phone.hasKeys()).toBe(false)
  phone.open()
  expect(phone.hasKeys()).toBe(true)
})

it('does not grow forever', () => {
  const phone = ready()
  phone.open()
  for (let i = 0; i < 40; i++) phone.go(chat(String(i)))
  expect(phone.depth()).toBe(12)
  for (let i = 0; i < 11; i++) phone.back()
  expect([phone.route().app, phone.isOpen()]).toEqual(['home', true])
})
