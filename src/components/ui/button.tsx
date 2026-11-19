import { SOUNDS } from '@/audio'
import { defaultProps } from '@/lib/utils'
import { debounce } from '@solid-primitives/scheduled'
import { createHotkeys, formatForDisplay, type Hotkey, type HotkeyCallback } from '@tanstack/solid-hotkeys'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { MoveDownIcon, MoveLeftIcon, MoveRightIcon, MoveUpIcon } from 'lucide-solid'
import { createEffect, createMemo, createSignal, splitProps, type ComponentProps } from 'solid-js'
import { Button as ButtonPrimitive } from './button-primitive'

export const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-base transition-all gap-2 [&_svg]:shrink-0 focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-transparent focus-visible:ring-offset-accent/30 focus-visible:ring-offset-1 disabled:*:pointer-events-none disabled:opacity-50 border-2 hover:[--boxShadowY-dynamic:3px] active:[--boxShadowY-dynamic:0px] cursor-pointer disabled:cursor-not-allowed will-change-[transform,colors] [&_svg]:will-change-transform [&_svg]:transition-transform ease-out duration-150 [&_svg]:ease-out [&_svg]:duration-150',
  {
    variants: {
      variant: {
        outline:
          'not-disabled:not-focus:hover:inset-shadow-tint-(--v-color)/50 not-disabled:hover:inset-shadow-tint-(--v-color)/50 not-disabled:hover:inset-shadow-[0_0_10px_0px] not-disabled:active:inset-shadow-tint-(--v-color)/50 not-disabled:active:inset-shadow-[0_0_10px_4px] not-disabled:aria-expanded:inset-shadow-tint-(--v-color)/50 not-disabled:aria-expanded:inset-shadow-[0_0_10px_2px]',
        toggle:
          'aria-expanded:bg-(--v-color) not-aria-expanded:bg-muted aria-expanded:opacity-100 not-aria-expanded:opacity-50 aria-expanded:border-tint-(--v-color)/50 not-aria-expanded:border-tint-muted/30',
        plain: 'border-none hover:text-accent focus-visible:text-accent bg-foreground/5',
        keycap: cn(`
          bg-white border-black/20! text-shade-ph-dark-cornflower-blue/50
          relative isolate size-8! text-xl!
          origin-center
          [--s:0.2em]
          [--boxShadowY-dynamic:var(--s)]
          -top-(--s)
          shadow-gray-400
          [box-shadow:0_var(--boxShadowY-dynamic)_0_0_var(--tw-shadow-color)]
          data-[pressed=true]:[--boxShadowY-dynamic:0]
          data-[pressed=true]:translate-y-(--s)
          active:[--boxShadowY-dynamic:0px]
          active:translate-y-(--s)
          aria-disabled:opacity-100
          aria-disabled:bg-gray-100
          aria-disabled:text-gray-400
          aria-disabled:shadow-gray-300
          aria-disabled:[--boxShadowY-dynamic:var(--s)]!
          aria-disabled:translate-y-0!
          aria-disabled:inset-shadow-[0_1px_2px_0_rgb(0_0_0/0.06)]
          group-[&]/tabs-list:[--s:0]
          group-[&]/tabs-list:border-4
          group-[&]/tabs-list:border-black!
          group-[&]/tabs-list:first:border-r-0
          group-[&]/tabs-list:first:rounded-r-none
          group-[&]/tabs-list:last:border-l-0
          group-[&]/tabs-list:last:rounded-l-none
        `),
      },
      inside: {
        tabs: '',
      },
      // animate: {
      //   'scale-icon':
      //     'not-disabled:not-aria-expanded:hover:[&_svg]:scale-90 not-disabled:hover:active:[&_svg]:scale-80 aria-expanded:[&_svg]:scale-85',
      // },
      size: {
        default: 'h-10 px-4 py-2 [&_svg]:size-5',
        md: 'h-8 p-4 text-xs [&_svg]:size-4',
        sm: 'h-6 p-3 text-xs [&_svg]:size-4',
        icon: 'size-8 [&_svg]:size-4.5',
        'icon-xs': 'size-6 [&_svg]:size-3.5',
        lg: 'h-20! p-4 min-w-20 w-auto! text-5xl!',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'default',
    },
  },
)

type ButtonProps = ButtonPrimitive.Props & VariantProps<typeof buttonVariants>

export function Button(componentProps: ButtonProps) {
  const props = defaultProps(componentProps, { variant: 'outline', animate: 'default' })
  const [local, rest] = splitProps(props, ['class', 'size', 'variant'])
  return <ButtonPrimitive data-slot="button" class={cn(buttonVariants(local))} {...rest} />
}

export interface KeycapProps extends ButtonProps {
  /** @default "E" */
  hotkey?: Hotkey
  label?: string
  onPress: HotkeyCallback
  onHold?: () => void
  sound?: {
    keydown?: Sound['ui'] | null
    keyup?: Sound['ui'] | null
  }
}

function KeycapButtonImpl(componentProps: KeycapProps) {
  let ref!: HTMLButtonElement
  const [local, rest] = splitProps(componentProps, [
    'hotkey',
    'onPress',
    'ref',
    'disabled',
    'class',
    'children',
    'label',
    'onHold',
    'sound',
  ])
  const [pressed, setPressed] = createSignal(false)

  let interval: NodeJS.Timeout | undefined
  let cleared = false

  const soundKeyup = createMemo(() => {
    if (local.sound?.keyup === null) return
    if (local.sound?.keyup === undefined) return SOUNDS.ui['keyup']
    return SOUNDS.ui[local.sound.keyup]
  })
  const soundKeydown = createMemo(() => {
    if (local.sound?.keydown === null) return
    if (local.sound?.keydown === undefined) return SOUNDS.ui['keydown']
    return SOUNDS.ui[local.sound.keydown]
  })

  function playSoundKeyup() {
    const up = soundKeyup()
    if (!up) return
    up.play('_sprite' in up && 'default' in (up._sprite as string[]) ? 'default' : undefined)
  }

  function playSoundKeydown() {
    const down = soundKeydown()
    const up = soundKeyup()
    if (!down) return
    if (up && up.playing()) up.stop()
    down.play('_sprite' in down && 'default' in (down._sprite as string[]) ? 'default' : undefined)
  }

  function stopInterval() {
    if (interval) clearInterval(interval)
    interval = undefined
  }

  const hold = debounce(() => {
    if (interval) clearInterval(interval)
    interval = setInterval(() => (cleared ? stopInterval() : local.onHold?.()), 200)
    local.onHold?.()
  }, 200)

  function release() {
    cleared = true
    hold.clear()
    stopInterval()
    cleared = false
  }

  createEffect(() => ref.setAttribute('data-pressed', pressed() ? 'true' : 'false'))
  createEffect(() => local.disabled && pressed() && setPressed(false))

  createHotkeys(
    [
      {
        hotkey: local.hotkey ?? 'E',
        options: {
          eventType: 'keydown',
          get enabled() {
            return !local.disabled
          },
        },
        callback: () => {
          if (local.disabled) return
          setPressed(true)
          hold()
          playSoundKeydown()
        },
      },
      {
        hotkey: local.hotkey ?? 'E',
        options: {
          eventType: 'keyup',
          get enabled() {
            return !local.disabled
          },
        },
        callback: (e, ctx) => {
          setPressed(false)
          release()
          playSoundKeyup()
          local.onPress(e, ctx)
        },
      },
    ],
    { requireReset: true, conflictBehavior: 'allow' },
  )

  return (
    <Button
      variant="keycap"
      disabled={local.disabled}
      class={cn('touch-manipulation', local.class)}
      ref={(el) => {
        ref = el
        typeof local.ref === 'function' ? local.ref(el) : (local.ref = el)
      }}
      {...rest}
    >
      <span>{local.label ?? formatForDisplay(local.hotkey ?? 'E', { separatorToken: '' })}</span>
      {local.children}
    </Button>
  )
}

function KeycapButtonContainer(props: ComponentProps<'div'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <div class={cn('flex items-center justify-center gap-3 w-max', local.class)} {...rest} />
}

function KeycapButtonLabel(props: ComponentProps<'span'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <span class={cn('comic text-xl', local.class)} {...rest} />
}

export const KeycapButton = {
  Container: KeycapButtonContainer,
  Keycap: KeycapButtonImpl,
  Label: KeycapButtonLabel,
}

export function KeycapLeft(props: KeycapProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <KeycapButton.Keycap hotkey="A" class={cn('*:first:relative *:first:-top-1', local.class)} {...rest}>
      <MoveLeftIcon class="absolute bottom-0 size-8" />
    </KeycapButton.Keycap>
  )
}

export function KeycapRight(props: KeycapProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <KeycapButton.Keycap hotkey="D" class={cn('*:first:relative *:first:-top-1', local.class)} {...rest}>
      <MoveRightIcon class="absolute bottom-0 size-8" />
    </KeycapButton.Keycap>
  )
}

export function KeycapUp(props: KeycapProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <KeycapButton.Keycap hotkey="W" class={cn('*:first:relative *:first:top-1 *:first:right-2', local.class)} {...rest}>
      <MoveUpIcon class="absolute right-0 size-8" />
    </KeycapButton.Keycap>
  )
}

export function KeycapDown(props: KeycapProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <KeycapButton.Keycap hotkey="S" class={cn('*:first:relative *:first:top-1 *:first:right-2', local.class)} {...rest}>
      <MoveDownIcon class="absolute right-0 size-8" />
    </KeycapButton.Keycap>
  )
}
