export type TextPart = { text: string; href?: string }

const WEB_ADDRESS = /https?:\/\/[^\s<>"]+/gi

/** Splits a message into plain text and web addresses. Only http and https become links, everything else stays text. */
export function linkify(message: string): TextPart[] {
  const parts: TextPart[] = []
  let end = 0
  for (const match of message.matchAll(WEB_ADDRESS)) {
    const text = withoutPunctuation(match[0])
    const href = webAddress(text)
    if (!href) continue
    if (match.index > end) parts.push({ text: message.slice(end, match.index) })
    parts.push({ text, href })
    end = match.index + text.length
  }
  if (end < message.length) parts.push({ text: message.slice(end) })
  return parts
}

/** The full stop of a sentence, or the bracket around an address, does not belong to it. */
function withoutPunctuation(address: string) {
  let text = address
  while (/[.,!?;:'*_)\]}]$/.test(text)) {
    if (text.endsWith(')') && count(text, '(') >= count(text, ')')) break
    text = text.slice(0, -1)
  }
  return text
}

const count = (text: string, char: string) => text.split(char).length - 1

function webAddress(text: string) {
  try {
    const url = new URL(text)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined
  } catch {
    return undefined
  }
}
