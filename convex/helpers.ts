import type { Doc } from './_generated/dataModel'
import { env } from './_generated/server'

export type PanelTypeChat = Extract<Doc<'floating_panels'>, { type: 'chat' }>
export type PanelTypeRTC = Extract<Doc<'floating_panels'>, { type: 'rtc' }>

export const CRON_NAME_OFFLINE_CHECKER = 'offlineChecker'

export async function sendMessageToBot(text: string): Promise<'sent' | 'not_configured' | 'failed'> {
  if (!env.TG_BOT_TOKEN || !env.TG_BOT_CHAT_ID) return 'not_configured'
  try {
    const response = await fetch(`https://api.telegram.org/bot${encodeURIComponent(env.TG_BOT_TOKEN)}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.TG_BOT_CHAT_ID, text }),
    })
    if (response.ok) return 'sent'
    console.warn('Telegram did not take the message', response.status)
  } catch {
    // The error can quote the URL, and the URL holds the bot token.
    console.warn('Could not reach Telegram')
  }
  return 'failed'
}
