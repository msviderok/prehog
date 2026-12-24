import { useCurrentUser } from '@/routes/-components/ConvexClerkProvider'
import { Show } from 'solid-js'
import { MessagePreview } from '../ChatMessages'
import { UserAvatar } from '../UserAvatar'
import { news } from './news'
import { phone } from './phone'
import { useNews } from './useNews'

/** Only for somebody with an account. */
export function WatchNews() {
  useNews()
  return null
}

/** What just came in, for a few seconds: on the phone while it is out, next to it otherwise. */
export function NewsCard(props: { onPhone?: boolean }) {
  const me = useCurrentUser()
  const card = () => (phone.isOpen() === !!props.onPhone && (phone.available() || undefined) ? news.card() : undefined)
  return (
    <div class="hog-card-place" role="status">
      <Show when={card()} keyed>
        {({ user, chatId, message }) => (
          <button
            type="button"
            class="hog-card on-paper"
            data-surface="paper"
            data-key="card"
            data-interactive="true"
            onClick={() => {
              const route = { app: 'chat' as const, chatId }
              news.setCard(undefined)
              if (phone.callPlace() === 'full') phone.setCallPlace('phone')
              if (phone.isOpen()) phone.go(route)
              else phone.open(route)
            }}
          >
            <UserAvatar user={user} showOnlineBadge={false} />
            <span class="what">
              <b>{user.fullname}</b>
              <span>
                <MessagePreview message={message} mine={message.userId === me()?._id} />
              </span>
            </span>
          </button>
        )}
      </Show>
    </div>
  )
}
