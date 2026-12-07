import { SOUNDS } from '@/audio'
import { Button, type ButtonProps } from '@/components/ui/button'
import { debounce } from '@solid-primitives/scheduled'
import { createFormatForDisplay, createHotkeys, type Hotkey, type HotkeyCallback } from '@tanstack/solid-hotkeys'
import { cn } from 'cn'
import { MoveDownIcon, MoveLeftIcon, MoveRightIcon, MoveUpIcon } from 'lucide-solid'
import { createEffect, createMemo, createSignal, onCleanup, splitProps, type ComponentProps } from 'solid-js'

export interface KeycapProps extends Omit<ButtonProps, 'size' | 'variant'> {
  /** @default "E" */
  hotkey?: Hotkey
  label?: string
  size?: 'default' | 'sm' | 'lg'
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
    'size',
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
  onCleanup(release)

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
    { requireReset: true, conflictBehavior: 'allow', capture: true },
  )

  return (
    <Button
      variant="keycap"
      size={local.size === 'sm' ? 'keycap-sm' : 'keycap'}
      disabled={local.disabled}
      class={cn('touch-manipulation', local.class)}
      ref={(el) => {
        ref = el
        typeof local.ref === 'function' ? local.ref(el) : (local.ref = el)
      }}
      {...rest}
      onClick={(e) => {
        if (local.disabled) return
        playSoundKeyup()
        local.onPress(e as any, {} as any)
        if (typeof rest.onClick === 'function') rest.onClick(e)
      }}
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
  return <span class={cn('font-display text-lg font-extrabold tracking-tight text-foreground', local.class)} {...rest} />
}

export const KeycapButton = {
  Container: KeycapButtonContainer,
  Keycap: KeycapButtonImpl,
  Label: KeycapButtonLabel,
}

export function KeycapLeft(props: KeycapProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <KeycapButton.Keycap hotkey="A" class={cn('*:first:relative *:first:-top-1.5', local.class)} {...rest}>
      <MoveLeftIcon class="absolute bottom-0.5 size-4" />
    </KeycapButton.Keycap>
  )
}

export function KeycapRight(props: KeycapProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <KeycapButton.Keycap hotkey="D" class={cn('*:first:relative *:first:-top-1.5', local.class)} {...rest}>
      <MoveRightIcon class="absolute bottom-0.5 size-4" />
    </KeycapButton.Keycap>
  )
}

export function KeycapUp(props: KeycapProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <KeycapButton.Keycap hotkey="W" class={cn('*:first:relative *:first:right-2', local.class)} {...rest}>
      <MoveUpIcon class="absolute right-1 size-4" />
    </KeycapButton.Keycap>
  )
}

export function KeycapDown(props: KeycapProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <KeycapButton.Keycap hotkey="S" class={cn('*:first:relative *:first:right-2', local.class)} {...rest}>
      <MoveDownIcon class="absolute right-1 size-4" />
    </KeycapButton.Keycap>
  )
}
