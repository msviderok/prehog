// Stands in for `convex-solidjs` in the chat and call components only. Nothing here reaches a real deployment.
import { batch, createMemo, createRoot, createSignal } from '__SOLID__'

const name = (fn) => fn[Symbol.for('functionName')]
const user = (id, fullname) => ({ _id: id, _creationTime: 1, externalId: id, fullname, presenceId: `p-${id}` })
const now = Date.now()
const dm = (id, chatId, userId, body, ago) => ({ _id: id, chatId, userId, body, type: 'dm', _creationTime: now - ago * 60_000 })
const call = (id, chatId, userId, body, ago) => ({ ...dm(id, chatId, userId, body, ago), type: 'system' })

const initial = () => ({
  me: user('me', 'Unknown User'),
  users: [
    user('u1', 'Unknown User'),
    user('u2', 'Marta Kowalczyk'),
    user('u3', 'Maximiliana Featherstonehaugh-Wolfeschlegelstein'),
    user('u4', 'Sam'),
    user('u5', 'Priya Raman'),
    user('u6', 'Jo Lee'),
  ],
  chats: [
    { _id: 'c1', with: 'u1' },
    { _id: 'c2', with: 'u2' },
    { _id: 'c3', with: 'u3' },
  ],
  messages: [
    dm('m1', 'c1', 'me', 'dqdqd', 60 * 24 * 15),
    dm('m2', 'c1', 'me', 'hey', 90),
    dm('m3', 'c2', 'me', 'Hi Marta! Did you see the new street?', 60 * 24 * 2),
    dm('m4', 'c2', 'u2', 'Yes, the tour building is great. Is the code public?', 60 * 24 * 2 - 3),
    dm('m5', 'c2', 'me', 'It is: https://github.com/PostHog/posthog/pulls?q=is%3Aopen (see the readme).', 40),
    call('m6', 'c2', 'me', { type: 'call', status: 'declined' }, 30),
    call('m7', 'c2', 'u2', { type: 'call', status: 'ended', duration: '4m 12s' }, 20),
    dm('m8', 'c2', 'u2', 'Thanks! <img src=x onerror=alert(1)> javascript:alert(1) http://example.com.', 8),
    dm('m9', 'c3', 'u3', 'Averyveryverylongwordwithoutanyspacesatallthatmustwrapsomewhereinsidethebubble', 60 * 26),
  ],
  online: ['u2'],
  typing: [],
  panels: [],
  activeCall: null,
})

const [state, setState] = createSignal(initial())
const set = (patch) => setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }))
let n = 100
const other = (s) => s.users.find((u) => u._id === s.activeCall?.them)
const chatWith = (s, id) => s.chats.find((c) => c.with === id)
const openPanel = (s, panel, { x, y }) => {
  const id = `f${n++}`
  const rest = s.panels.filter((p) => !(p.type === panel.type && p.chatId === panel.chatId))
  return [...rest, { _id: id, userId: 'me', positionId: `pos-${id}`, x, y, zIndex: rest.length + 1, ...panel }]
}

const queries = {
  'users:current': (s) => s.me,
  'users:usersWithChat': (s) => s.chats.map((c) => s.users.find((u) => u._id === c.with)),
  'users:unconnectedUsers': (s) => s.users.filter((u) => !chatWith(s, u._id)),
  'users:isOnline': (s, a) => s.online.includes(a.userId),
  'users:byChatId': (s, a) => s.users.find((u) => u._id === s.chats.find((c) => c._id === a.chatId)?.with),
  'users:floatingPanels': (s) => s.panels,
  'chats:byId': (s, a) => s.chats.find((c) => c._id === a.chatId) ?? null,
  'chats:findByUserId': (s, a) => chatWith(s, a.userId) ?? null,
  'chats:messages': (s, a) => s.messages.filter((m) => m.chatId === a.chatId),
  'chats:lastMessage': (s, a) => s.messages.findLast((m) => m.chatId === a.chatId) ?? null,
  'chats:isTyping': (s, a) => s.typing.includes(a.userId),
  'floatingPanels:findById': (s, a) => s.panels.find((p) => p._id === a.id) ?? null,
  'floatingPanels:position': (s, a) => s.panels.find((p) => p.positionId === a.id) ?? null,
  'floatingPanels:byType': (s, a) => s.panels.find((p) => p.type === a.params.type && p.chatId === a.params.chatId) ?? null,
  'activeCall:get': (s) => s.activeCall && (s.activeCall.role === 'host' ? { fromUserId: 'me', toUserId: s.activeCall.them } : { fromUserId: s.activeCall.them, toUserId: 'me' }),
  'activeCall:status': (s) => s.activeCall?.status ?? null,
  'activeCall:findTheirUser': (s) => other(s) ?? null,
  'activeCall:myRole': (s) => s.activeCall?.role ?? null,
  'activeCall:startedAt': (s) => s.activeCall?.startedAt ?? null,
  'activeCall:isCallEstablished': (s) => s.activeCall?.status === 'in-progress',
  'activeCall:findMyParticipant': (s) => s.activeCall && { role: s.activeCall.role },
  'activeCall:myAudio': (s) => s.activeCall?.myAudio ?? false,
  'activeCall:myVideo': (s) => s.activeCall?.myVideo ?? false,
  'activeCall:theirAudio': (s) => s.activeCall?.theirAudio ?? false,
  'activeCall:theirVideo': (s) => s.activeCall?.theirVideo ?? false,
  'activeCall:canSendOfferRtcMessage': () => false,
  'activeCall:canSendAnswerRtcMessage': () => false,
  'activeCall:canClaimAnswer': () => false,
  'activeCall:iceCandidateRtcMessages': () => [],
}
const endCall = () => set((s) => ({ activeCall: null, panels: s.panels.filter((p) => p.type !== 'rtc') }))
const patchCall = (patch) => set((s) => ({ activeCall: { ...s.activeCall, ...patch } }))
const mutations = {
  'chats:openChat': (a) => set((s) => ({ panels: openPanel(s, { type: 'chat', chatId: chatWith(s, a.userId)._id }, a) })),
  'chats:initChat': (a) => {
    const known = chatWith(state(), a.userId)
    if (known) return known._id
    const chat = { _id: `c${n++}`, with: a.userId }
    set((s) => ({ chats: [...s.chats, chat], panels: a.x === undefined ? s.panels : openPanel(s, { type: 'chat', chatId: chat._id }, a) }))
    return chat._id
  },
  'chats:sendMessage': (a) => {
    if (window.__mock.failSends) throw new Error('offline')
    set((s) => ({ messages: [...s.messages, dm(`m${n++}`, a.chatId, 'me', a.body, 0)] }))
  },
  'floatingPanels:remove': (a) => set((s) => ({ panels: s.panels.filter((p) => p._id !== a.floatingPanelId) })),
  'floatingPanels:updatePosition': (a) => set((s) => ({ panels: s.panels.map((p) => (p.positionId === a.id ? { ...p, x: a.x, y: a.y } : p)) })),
  'calls:initCall': (a) => set((s) => ({ activeCall: { them: a.userId, role: 'host', status: 'preparing' }, panels: openPanel(s, { type: 'rtc' }, a) })),
  'activeCall:start': () => patchCall({ status: 'awaiting-response' }),
  'activeCall:accept': () => patchCall({ status: 'in-progress', startedAt: Date.now(), myAudio: true, theirAudio: true }),
  'activeCall:toggleAudio': (a) => patchCall({ myAudio: a.audio }),
  'activeCall:toggleVideo': (a) => patchCall({ myVideo: a.video }),
  'activeCall:cancel': endCall,
  'activeCall:end': endCall,
  'activeCall:reject': endCall,
}

const read = (v) => (typeof v === 'function' ? v() : v)
export function useQuery(fn, args, options) {
  const id = name(fn)
  if (!queries[id]) console.error('mock: no query', id)
  let last = read(options)?.initialData
  const data = createMemo(() => {
    const o = read(options)
    if (o?.enabled === false) return o?.keepPreviousData ? last : undefined
    return (last = queries[id]?.(state(), read(args)))
  }, undefined, { equals: (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b) })
  return { data, error: () => undefined, isLoading: () => false, isStale: () => false, refetch() {} }
}
export function useMutation(fn) {
  const id = name(fn)
  const [isLoading, setLoading] = createSignal(false)
  const [error, setError] = createSignal()
  const run = async (args) => {
    window.__mock.calls.push([id, args])
    setLoading(true)
    await new Promise((r) => setTimeout(r, window.__mock.latency))
    try {
      return batch(() => mutations[id]?.(args))
    } catch (e) {
      setError(e)
      throw e
    } finally {
      setLoading(false)
    }
  }
  return { mutate: run, mutateAsync: run, data: () => undefined, error, isLoading, reset() {} }
}
export const useAction = useMutation
export const useCurrentUser = () => createMemo(() => state().me)
window.__mock ??= { calls: [], latency: 60, failSends: false, set, state, openPanel, reset: () => setState(initial()), onlineIds: () => state().online }
