import {
  Avatar,
  AvatarBadgeOnline,
  AvatarFallback,
  AvatarImage,
  type AvatarVariants,
} from '@/components/ui/avatar'
import { api } from '@/convex/api'
import type { Doc } from '@/convex/dataModel'
import { useQuery } from 'convex-solidjs'
import { Show, splitProps, type ComponentProps } from 'solid-js'

export type UserAvatarProps = ComponentProps<typeof Avatar> &
  AvatarVariants & {
    user?: Doc<'users'>
    isLoading?: boolean
    showOnlineBadge?: boolean
    inlineBadge?: boolean
    badgeClass?: string
  }

export function UserAvatar(props: UserAvatarProps) {
  const [local, rest] = splitProps(props, [
    'user',
    'showOnlineBadge',
    'inlineBadge',
    'badgeClass',
    'children',
  ])

  const { data: isOnline } = useQuery(
    api.users.isOnline,
    () => ({ userId: local.user?._id as any }),
    () => ({ enabled: local.user != null && (local.showOnlineBadge ?? true) }),
  )

  return (
    <Avatar {...rest}>
      <AvatarImage src={local.user?.avatar} />
      <AvatarFallback fullName={local.user?.fullname} />
      <Show when={local.showOnlineBadge ?? true}>
        <AvatarBadgeOnline isOnline={isOnline()} inline={local.inlineBadge} class={local.badgeClass} />
      </Show>
      {local.children}
    </Avatar>
  )
}
