import { SOUNDS } from '@/audio'
import { defaultProps } from '@/lib/utils'
import { debounce } from '@solid-primitives/scheduled'
import { createFormatForDisplay, createHotkeys, type Hotkey, type HotkeyCallback } from '@tanstack/solid-hotkeys'
import { cn } from 'cn'
import { MoveDownIcon, MoveLeftIcon, MoveRightIcon, MoveUpIcon } from 'lucide-solid'
import { createEffect, createMemo, createSignal, splitProps, type ComponentProps } from 'solid-js'
import { tv, type VariantProps } from 'tailwind-variants/lite'
import { Button as ButtonPrimitive } from './button-primitive'

// not-disabled:hover:inset-shadow-[0_0_10px_0px] not-disabled:hover:inset-shadow-tint-(--v-color)/50 not-disabled:not-focus:hover:inset-shadow-tint-(--v-color)/50 not-disabled:active:inset-shadow-[0_0_10px_4px] not-disabled:active:inset-shadow-tint-(--v-color)/50 not-disabled:aria-expanded:inset-shadow-[0_0_10px_2px] not-disabled:aria-expanded:inset-shadow-tint-(--v-color)/50

export const buttonVariants = tv({
  base: cn(
    'relative isolate inline-flex origin-center cursor-pointer items-center justify-center rounded-base border-2 border-black/20 bg-white whitespace-nowrap text-shade-ph-dark-cornflower-blue/50 shadow-gray-400 transition-all duration-150 ease-out will-change-[transform,colors] focus-visible:ring-1 focus-visible:ring-transparent focus-visible:ring-offset-1 focus-visible:ring-offset-accent/30 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-50 disabled:*:pointer-events-none aria-disabled:bg-gray-100 aria-disabled:text-gray-400 aria-disabled:opacity-100 aria-disabled:shadow-gray-300 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-150 [&_svg]:ease-out [&_svg]:will-change-transform not-disabled:not-aria-expanded:hover:[&_svg]:scale-90 not-disabled:hover:active:[&_svg]:scale-80 aria-expanded:[&_svg]:scale-85',

    // oxfmt-ignore
    `
    [box-shadow:0_var(--boxShadowY-dynamic)_0_0_var(--tw-shadow-color)]
    [--boxShadowY-dynamic:var(--s)]
    [--s:0.2em]
    hover:[--boxShadowY-dynamic:3px]
    active:translate-y-(--s)
    active:[--boxShadowY-dynamic:0px]
    aria-disabled:translate-y-0!
    aria-disabled:inset-shadow-[0_1px_2px_0_rgb(0_0_0/0.06)]
    aria-disabled:[--boxShadowY-dynamic:var(--s)]!
    data-[pressed=true]:translate-y-(--s)
    data-[pressed=true]:[--boxShadowY-dynamic:0]
    `,

    // oxfmt-ignore
    `
    `,
  ),

  variants: {
    variant: {
      outline:
        'not-disabled:hover:inset-shadow-[0_0_10px_0px] not-disabled:hover:inset-shadow-tint-(--v-color)/50 not-disabled:not-focus:hover:inset-shadow-tint-(--v-color)/50 not-disabled:active:inset-shadow-[0_0_10px_4px] not-disabled:active:inset-shadow-tint-(--v-color)/50 not-disabled:aria-expanded:inset-shadow-[0_0_10px_2px] not-disabled:aria-expanded:inset-shadow-tint-(--v-color)/50',
    },
    size: {
      default: 'h-16 min-w-16 gap-2 p-4 text-4xl [&_svg]:size-6.5',
      sm: 'h-10 min-w-10 p-1 text-xl [&_svg]:size-5',
    },
  },
  defaultVariants: {
    variant: 'outline',
    size: 'default',
  },
})

export type ExtraButtonProps = VariantProps<typeof buttonVariants>

type ButtonProps = ButtonPrimitive.Props & ExtraButtonProps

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
  const formatForDisplay = createFormatForDisplay()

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
  return <div class={cn('flex w-max items-center justify-center gap-3', local.class)} {...rest} />
}

function KeycapButtonLabel(props: ComponentProps<'span'>) {
  const [local, rest] = splitProps(props, ['class'])
  return <span class={cn('text-xl comic', local.class)} {...rest} />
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
      <MoveLeftIcon class="absolute bottom-0" />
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
