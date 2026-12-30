import { defineSchema, defineTable } from 'convex/server'
import type { Validator } from 'convex/values'
import { v } from 'convex/values'
import { layoutKey, snapshot, uploadFields } from './layoutPublishingFields'
import { introTourStatus, introTourStep, introTourTrack, sceneSchema, worldSettings, walkthroughStopId } from './fields'

export default defineSchema({
  layout_uploads: defineTable(uploadFields.extend({ uploadedAt: v.number() })).index('by_sha256', ['sha256']),
  layout_upload_leases: defineTable({ sha256: v.string(), lease: v.string(), expires: v.number() }).index('by_sha256', [
    'sha256',
  ]),
  layout_drafts: defineTable({
    owner: v.id('users'),
    key: layoutKey,
    version: v.number(),
    updatedAt: v.number(),
    snapshot,
  }).index('by_owner_key', ['owner', 'key']),
  layout_revisions: defineTable({
    key: layoutKey,
    revision: v.number(),
    date: v.number(),
    description: v.optional(v.string()),
    changes: v.optional(v.string()),
    restoredFrom: v.optional(v.number()),
    /** Written by the engine while somebody edits, see `saveLive`. */
    autosaved: v.optional(v.boolean()),
    snapshot,
  }).index('by_key_revision', ['key', 'revision']),
  layout_live: defineTable({
    key: layoutKey,
    revision: v.number(),
    snapshot,
  }).index('by_key', ['key']),
  /** How often each visitor pinged me on Telegram, see `model/pings.ts`. */
  ping_cooldowns: defineTable({
    key: v.string(),
    startedAt: v.number(),
    count: v.number(),
  }).index('by_key', ['key']),
  world_settings: defineTable({ settings: worldSettings, updatedAt: v.number() }),
  application_walkthrough: defineTable({
    userId: v.id('users'),
    visited: v.array(walkthroughStopId),
  }).index('by_user', ['userId']),
  /** Where somebody is on Hawg's walk down the street, for users (`user:<id>`) and guests (`visitor:<uuid>`). */
  intro_guide_state: defineTable({
    ownerKey: v.string(),
    introSeen: v.boolean(),
    tourStatus: introTourStatus,
    tourTrack: v.optional(introTourTrack), // absent in rows saved before there were two
    tourStep: introTourStep,
    updatedAt: v.number(),
  }).index('by_owner', ['ownerKey']),
  users: defineTable({
    // Clerk ID, stored in the subject JWT field
    externalId: v.string(),
    fullname: v.string(),
    avatar: v.optional(v.string()),
    presenceId: v.id('presence'),
    gameEventBatchesId: v.id('game_event_batches'),
    gameUserPositionId: v.id('game_user_positions'),
    gameUserStateId: v.id('game_user_state'),
  })
    .index('by_clerkId', ['externalId'])
    .index('by_presence', ['presenceId']),
  presence: defineTable({
    isOnline: v.boolean(),
    heartbeatId: v.id('heartbeats'),
  }).index('by_online', ['isOnline']),
  heartbeats: defineTable({
    lastSeen: v.number(),
  }),
  game_user_positions: defineTable({
    x: v.number(),
    y: v.optional(v.number()),
  }),
  game_user_state: defineTable({
    scene: sceneSchema,
    movementDir: v.union(v.literal('left'), v.literal('right')),
    isWalking: v.boolean(),
    isRunning: v.boolean(),
    hat: v.number(),
    skin: v.number(),
    /** Which phone they have, see `LOOKS` in `game-ui/phone/looks.tsx`. */
    phone: v.optional(v.number()),
    /** They are looking at it right now. */
    phoneOut: v.optional(v.boolean()),
    y: v.number(),
    lastKnownXPosition: v.optional(
      v.object({
        main: v.optional(v.number()),
        experience: v.optional(v.number()),
        /** The old name, see `migrations.ts`. */
        tour: v.optional(v.number()),
        application: v.optional(v.number()),
        pet: v.optional(v.number()),
        personal: v.optional(v.number()),
      }),
    ),
  }),
  game_user_last_known_x: defineTable({
    userId: v.id('users'),
    scene: sceneSchema,
    x: v.number(),
  })
    .index('by_user', ['userId'])
    .index('by_user_scene', ['userId', 'scene']),
  game_event_batches: defineTable({
    batch: v.array(
      v.union(
        v.object({
          type: v.literal('move'),
          x: v.number(),
          y: v.optional(v.number()),
          t: v.number(),
        }),
      ),
    ),
  }),
  users_online_count: defineTable({
    count: v.number(),
  }),
  chats: defineTable({}),
  chat_members: defineTable({
    chatId: v.id('chats'),
    userId: v.id('users'),
    isTyping: v.boolean(),
  })
    .index('by_user', ['userId'])
    .index('by_chat', ['chatId'])
    .index('by_chat_user', ['chatId', 'userId']),
  chat_messages: defineTable(
    v.union(
      v.object({
        type: v.literal('dm'),
        chatId: v.id('chats'),
        userId: v.id('users'),
        body: v.string(),
      }),
      v.object({
        type: v.literal('system'),
        chatId: v.id('chats'),
        userId: v.id('users'),
        body: v.union(
          v.object({
            type: v.literal('call'),
            status: v.literal('declined'),
          }),
          v.object({
            type: v.literal('call'),
            status: v.literal('ended'),
            duration: v.string(),
          }),
        ),
      }),
    ),
  )
    .index('by_user', ['userId'])
    .index('by_chat', ['chatId'])
    .index('by_chat_user', ['chatId', 'userId']),
  floating_panels: defineTable(
    v.union(
      v.object({
        type: v.literal('chat'),
        userId: v.id('users'),
        chatId: v.id('chats'),
        positionId: v.id('floating_panels_position'),
      }),
      v.object({
        type: v.literal('rtc'),
        userId: v.id('users'),
        callId: v.id('calls'),
        positionId: v.id('floating_panels_position'),
      }),
    ),
  )
    .index('by_user', ['userId'])
    .index('by_call', ['callId'])
    .index('by_user_type', ['userId', 'type'])
    .index('by_user_chat', ['userId', 'chatId'])
    .index('by_user_call', ['userId', 'callId']),
  floating_panels_position: defineTable({
    x: v.number(),
    y: v.number(),
    zIndex: v.number(),
  }).index('by_layer', ['zIndex']),
  calls: defineTable({
    fromUserId: v.id('users'),
    toUserId: v.id('users'),
    status: v.union(v.literal('preparing'), v.literal('awaiting-response'), v.literal('in-progress')),
    startedAt: v.optional(v.number()),
  })
    .index('by_from', ['fromUserId'])
    .index('by_to', ['toUserId'])
    .index('by_status', ['status'])
    .index('by_from_to', ['fromUserId', 'toUserId']),
  call_participants: defineTable({
    callId: v.id('calls'),
    userId: v.id('users'),
    role: v.union(v.literal('host'), v.literal('participant')),
    status: v.optional(v.union(v.literal('invited'), v.literal('joined'))),
    audio: v.boolean(),
    video: v.boolean(),
  })
    .index('by_call', ['callId'])
    .index('by_user', ['userId'])
    .index('by_call_user', ['callId', 'userId'])
    .index('by_call_role', ['callId', 'role']),
  call_rtc_messages: defineTable(
    v.union(
      v.object({
        callId: v.id('calls'),
        toUserId: v.id('users'),
        claimed: v.boolean(),
        type: v.union(v.literal('offer'), v.literal('answer')),
        data: v.record(v.string(), v.any()) as Validator<RTCSessionDescriptionInit>,
      }),
      v.object({
        callId: v.id('calls'),
        toUserId: v.id('users'),
        claimed: v.boolean(),
        type: v.literal('ice-candidate'),
        data: v.record(v.string(), v.any()) as Validator<RTCIceCandidateInit>,
      }),
    ),
  )
    .index('by_call', ['callId'])
    .index('by_call_type', ['callId', 'type'])
    .index('by_toUser_call', ['toUserId', 'callId'])
    .index('by_toUser_call_type', ['toUserId', 'callId', 'type'])
    .index('by_toUser_call_type_claimed', ['toUserId', 'callId', 'type', 'claimed']),
})
