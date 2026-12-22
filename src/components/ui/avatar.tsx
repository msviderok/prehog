import { Avatar as AvatarPrimitive } from '@msviderok/base-ui-solid/avatar'
import { cn } from 'cn'
import { createMemo, splitProps, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'

const avatarVariants = tv({
  slots: {
    base: 'group/avatar relative flex shrink-0 items-center rounded-full outline select-none',
    image: 'aspect-square size-full rounded-full object-cover',
    fallback:
      'flex size-full items-center justify-center rounded-full bg-muted text-xs text-muted-foreground group-data-[variant=on-call]/avatar:text-5xl',
    badge:
      'absolute right-0 bottom-0 z-10 inline-flex size-2 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-background select-none delay-1500 group-data-[loading=true]/avatar:animate-bounce [&>svg]:hidden',
    group: 'group/avatar-group flex -space-x-2 *:data-[slot=avatar]:ring-2 *:data-[slot=avatar]:ring-background',
    groupCount:
      'relative flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs/relaxed text-muted-foreground ring-2 ring-background group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=sm]/avatar-group:size-6 [&>svg]:size-4 group-has-data-[size=lg]/avatar-group:[&>svg]:size-5 group-has-data-[size=sm]/avatar-group:[&>svg]:size-3',
  },
  variants: {
    variant: {
      default: { base: '-top-0.5 size-7' },
      'on-call': { base: 'size-26' },
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type AvatarVariants = VariantProps<typeof avatarVariants>

function Avatar(props: AvatarPrimitive.Root.Props & AvatarVariants & { isLoading?: boolean }) {
  const [local, rest] = splitProps(props, ['class', 'variant', 'isLoading'])
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-loading={local.isLoading}
      data-variant={local.variant}
      class={cn(avatarVariants({ variant: local.variant }).base(), local.class)}
      {...rest}
    />
  )
}

function AvatarImage(props: AvatarPrimitive.Image.Props) {
  const [local, rest] = splitProps(props, ['class', 'src'])
  // Clerk replaces the whole user when it refreshes the session. The same picture must not load again then,
  // because the initials show until it has.
  const src = createMemo(() => local.src)
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      class={cn(avatarVariants().image(), local.class)}
      src={src()}
      {...rest}
    />
  )
}

function AvatarFallback(props: AvatarPrimitive.Fallback.Props & { fullName?: string | null }) {
  const [local, rest] = splitProps(props, ['class', 'children', 'fullName'])
  const getUserFallback = createMemo(() => {
    const fullName = local.fullName
    if (fullName == null) return ''
    const [firstname = '', lastname = ''] = fullName.split(' ')
    return `${firstname[0] ?? ''}${lastname[0] ?? ''}`
  })

  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      class={cn(avatarVariants().fallback(), local.class)}
      {...rest}
    >
      {local.children ?? getUserFallback()}
    </AvatarPrimitive.Fallback>
  )
}

function AvatarBadge(props: ComponentProps<'span'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <span data-slot="avatar-badge" class={cn(avatarVariants().badge(), local.class)} {...rest} />
}

function AvatarBadgeOnline(props: ComponentProps<'span'> & { isOnline?: boolean; inline?: boolean }) {
  const [local, rest] = splitProps(props, ['class', 'isOnline', 'style', 'inline'])
  return (
    <AvatarBadge
      data-online={local.isOnline}
      class={cn(
        'opacity-0 data-[online=true]:bg-status-online data-[online=true]:opacity-100 group-data-[loading=true]/avatar:animate-bounce',
        local.inline && 'relative -top-0.5',
        local.class,
      )}
      style={typeof local.style === 'string' ? local.style : { 'animation-delay': '500ms', 'transition-delay': '0ms' }}
      {...rest}
    />
  )
}

function AvatarGroup(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <div data-slot="avatar-group" class={cn(avatarVariants().group(), local.class)} {...rest} />
}

function AvatarGroupCount(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <div data-slot="avatar-group-count" class={cn(avatarVariants().groupCount(), local.class)} {...rest} />
}

export { Avatar, AvatarBadge, AvatarBadgeOnline, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage }
