import { api } from '@/convex/api'
import type { Id } from '@/convex/dataModel'
import { debounce, throttle } from '@solid-primitives/scheduled'
import { useMutation } from 'convex-solidjs'
import { SendIcon } from 'lucide-solid'
import { onMount, Show } from 'solid-js'
import { createStore } from 'solid-js/store'
import { openWindows } from './openWindows'

/** What was written but not sent, per chat. It moves along between the phone and a window. */
const [drafts, setDrafts] = createStore<Record<string, { text: string; failed: boolean } | undefined>>({})

export function Composer(props: { chatId: Id<'chats'> }) {
  // The chat of a composer never changes, and a message that fails after it is gone belongs to that chat.
  const { chatId } = props
  let field!: HTMLTextAreaElement
  onMount(() => openWindows.takesFocus(chatId) && field.focus())
  const text = () => drafts[chatId]?.text ?? ''
  const write = (next: string, failed = false) => setDrafts(chatId, { text: next, failed })
  const sendMessage = useMutation(api.chats.sendMessage)
  const setIsTyping = useMutation(api.chats.setIsTyping)
  const signalTypingStart = throttle(() => setIsTyping.mutate({ isTyping: true, chatId }), 500)
  const signalTypingEnd = debounce(() => setIsTyping.mutate({ isTyping: false, chatId }), 1000)

  /** The field stays enabled and focused while this runs, or the next keys would move the hedgehog. */
  async function send() {
    const body = text().trim()
    if (!body) return
    write('')
    signalTypingStart.clear()
    signalTypingEnd.clear()
    void setIsTyping.mutate({ isTyping: false, chatId })
    try {
      await sendMessage.mutateAsync({ chatId, body })
    } catch (error) {
      console.warn('Could not send the message', error)
      write(text() ? `${body}\n${text()}` : body, true)
    }
  }

  return (
    <form
      class="composer"
      onSubmit={(event) => {
        event.preventDefault()
        void send()
      }}
    >
      <Show when={drafts[chatId]?.failed}>
        <p role="alert">That didn’t go through. Try sending it again.</p>
      </Show>
      <textarea
        ref={field}
        name="message"
        rows="1"
        data-key="field"
        aria-label="Message"
        placeholder="Write a message"
        enterkeyhint="send"
        autocomplete="off"
        value={text()}
        onInput={(event) => {
          write(event.currentTarget.value, drafts[chatId]?.failed)
          signalTypingStart()
          signalTypingEnd()
        }}
        onKeyDown={(event) => {
          // Back to the street.
          if (event.key === 'Escape') event.currentTarget.blur()
          if (event.key !== 'Enter' || event.isComposing) return
          if (event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return
          event.preventDefault()
          void send()
        }}
      />
      <button
        type="submit"
        class="ink-button gold"
        data-key="send"
        aria-label="Send"
        aria-disabled={!text().trim()}
        // Keeps the focus in the field, and the keyboard of a phone open.
        onMouseDown={(event) => event.preventDefault()}
      >
        <SendIcon aria-hidden="true" />
        <span class="label">Send</span>
      </button>
    </form>
  )
}
