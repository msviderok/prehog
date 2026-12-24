import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import * as Chats from './model/chats'
import * as FloatingPanels from './model/floatingPanels'
import * as Users from './model/users'

/** Starts a chat, or finds the one there is. It gets a window on the street only if there is a place for it. */
export const initChat = mutation({
  args: {
    x: v.optional(v.number()),
    y: v.optional(v.number()),
    userId: v.id('users'),
  },
  returns: v.id('chats'),
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    const existing = await Chats.getDirectChatWithUser(ctx, args.userId)
    if (existing) return existing._id
    const newChatId = await ctx.db.insert('chats', {})

    await ctx.db.insert('chat_members', { chatId: newChatId, userId: user._id, isTyping: false })
    await ctx.db.insert('chat_members', { chatId: newChatId, userId: args.userId, isTyping: false })

    if (args.x !== undefined && args.y !== undefined) {
      await FloatingPanels.createNewPanel(ctx, {
        x: args.x,
        y: args.y,
        type: 'chat',
        chatId: newChatId,
        userId: user._id,
      })
    }
    return newChatId
  },
})

export const openChat = mutation({
  args: {
    x: v.number(),
    y: v.number(),
    userId: v.id('users'),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    const directChat = await Chats.getDirectChatWithUser(ctx, args.userId)
    if (!directChat) throw new Error('No direct chat found')
    await FloatingPanels.createNewPanel(ctx, {
      x: args.x,
      y: args.y,
      type: 'chat',
      chatId: directChat._id,
      userId: user._id,
    })
  },
})

export const lastMessage = query({
  args: {
    chatId: v.id('chats'),
  },
  handler: async (ctx, args) => {
    const lastMessage = await Chats.getLastMessage(ctx, args.chatId)
    return lastMessage
  },
})

export const sendMessage = mutation({
  args: {
    chatId: v.id('chats'),
    body: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await Users.getCurrentUser(ctx)
    await ctx.db.insert('chat_messages', { ...args, type: 'dm', userId: user._id })
  },
})

export const messages = query({
  args: {
    chatId: v.id('chats'),
  },
  handler: async (ctx, args) => {
    const messages = await ctx.db
      .query('chat_messages')
      .withIndex('by_chat', (q) => q.eq('chatId', args.chatId))
      .collect()
    return messages
  },
})

export const byId = query({
  args: {
    chatId: v.id('chats'),
  },
  handler: async (ctx, args) => {
    const chat = await ctx.db.get(args.chatId)
    return chat
  },
})

export const findByUserId = query({
  args: { userId: v.id('users') },
  handler: async (ctx, args) => {
    const directChat = await Chats.getDirectChatWithUser(ctx, args.userId)

    return directChat
  },
})

export const setIsTyping = mutation({
  args: {
    chatId: v.id('chats'),
    isTyping: v.boolean(),
  },
  handler: async (ctx, args) => {
    const member = await Chats.getMyChatMembership(ctx, args.chatId)
    if (member.isTyping === args.isTyping) return
    await ctx.db.patch('chat_members', member._id, { isTyping: args.isTyping })
  },
})

export const isTyping = query({
  args: {
    userId: v.id('users'),
    chatId: v.id('chats'),
  },
  handler: async (ctx, args) => {
    // Throws for somebody who is not in this chat.
    await Chats.getMyChatMembership(ctx, args.chatId)
    const them = await ctx.db
      .query('chat_members')
      .withIndex('by_chat_user', (q) => q.eq('chatId', args.chatId).eq('userId', args.userId))
      .unique()
    return them?.isTyping ?? false
  },
})

export const getMembers = query({
  args: {
    chatId: v.id('chats'),
  },
  handler: async (ctx, args) => {
    const members = await ctx.db
      .query('chat_members')
      .withIndex('by_chat', (q) => q.eq('chatId', args.chatId))
      .collect()
    return members
  },
})
