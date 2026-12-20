import { assets, type Assets, type RouteAsset } from '@/routeAssets.gen'
import { createEffect, createMemo, createSignal, For, onCleanup, Show, type ParentProps } from 'solid-js'
import { ChoiceRow, type Choice } from './Choice'
import { registerEncounterSlot, useEncounterUi, useInteractiveNode } from '../interactive-layer/context'
import { encounterPrefs } from './encounterPrefs'

type Portrait = {
  routeId: keyof Assets
  asset: string
  crop: { x: number; y: number; size: number }
}

type TalkProps = ParentProps<{ portrait: Portrait; name: string; sub?: string; choices?: readonly Choice[] }>

export function Talk(props: TalkProps) {
  return registerEncounterSlot('talk', () => <TalkView {...props} />)
}

const catalog: Record<string, Record<string, RouteAsset>> = assets

function TalkView(props: TalkProps) {
  const { id } = useInteractiveNode()
  const { active, reduced } = useEncounterUi()
  const [ready, setReady] = createSignal(false)
  let text!: HTMLParagraphElement
  let chars: HTMLElement[] | undefined
  let finishTyping: (() => void) | undefined

  const portraitStyle = createMemo(() => {
    const { routeId, asset, crop } = props.portrait
    const image = catalog[routeId]?.[asset]
    if (!image) return {}
    const { src, size } = image
    const position = (offset: number, dimension: number) =>
      dimension === crop.size ? '0%' : `${(offset / (dimension - crop.size)) * 100}%`
    return {
      'background-image': `url("${src}")`,
      'background-size': `${(size.width / crop.size) * 100}% ${(size.height / crop.size) * 100}%`,
      'background-position': `${position(crop.x, size.width)} ${position(crop.y, size.height)}`,
    }
  })

  createEffect(() => {
    setReady(false)
    if (!active()) return
    const seen = encounterPrefs.seen(id)
    if (!seen) encounterPrefs.markSeen(id)
    if (reduced() || seen) {
      chars?.forEach((char) => char.classList.add('v'))
      if (reduced()) {
        setReady(true)
      } else {
        const timer = setTimeout(() => setReady(true), 310)
        onCleanup(() => clearTimeout(timer))
      }
      return
    }

    const letters = (chars ??= splitText(text))
    letters.forEach((char) => char.classList.remove('v'))
    let index = 0
    let typing: ReturnType<typeof setInterval> | undefined
    let choices: ReturnType<typeof setTimeout> | undefined
    let consumedKey: string | undefined
    const start = setTimeout(() => {
      typing = setInterval(() => {
        letters[index++]?.classList.add('v')
        if (index >= letters.length) finishTyping?.()
      }, 25)
    }, 350)

    finishTyping = () => {
      clearTimeout(start)
      clearInterval(typing)
      letters.forEach((char) => char.classList.add('v'))
      finishTyping = undefined
      choices = setTimeout(() => setReady(true), 120)
    }

    const keydown = (event: KeyboardEvent) => {
      if (event.code !== consumedKey) {
        if (!finishTyping || !['Space', 'Enter', 'KeyE', 'KeyI'].includes(event.code)) return
        const target = event.target
        if (
          target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          (target instanceof HTMLElement && target.isContentEditable)
        )
          return
        consumedKey = event.code
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      finishTyping?.()
    }
    const keyup = (event: KeyboardEvent) => {
      if (event.code !== consumedKey) return
      consumedKey = undefined
      event.stopImmediatePropagation()
    }
    window.addEventListener('keydown', keydown, true)
    window.addEventListener('keyup', keyup, true)
    onCleanup(() => {
      clearTimeout(start)
      clearInterval(typing)
      clearTimeout(choices)
      window.removeEventListener('keydown', keydown, true)
      window.removeEventListener('keyup', keyup, true)
      finishTyping = undefined
    })
  })

  return (
    <div class="dlg" classList={{ ready: ready() }} onClick={() => finishTyping?.()}>
      <div class="portrait" style={portraitStyle()} />
      <span class="name">
        {props.name}
        <Show when={props.sub}>
          <small>· {props.sub}</small>
        </Show>
      </span>
      <p class="text" ref={text}>
        {props.children}
      </p>
      <Show when={props.choices?.length}>
        <div class="choices">
          <For each={props.choices}>
            {(choice, index) => <ChoiceRow choice={choice} index={index()} enabled={ready()} />}
          </For>
        </div>
      </Show>
    </div>
  )
}

function splitText(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest('[data-typewriter-ignore]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  })
  const textNodes: Text[] = []
  while (walker.nextNode()) textNodes.push(walker.currentNode as Text)
  for (const text of textNodes) {
    const fragment = document.createDocumentFragment()
    for (const letter of text.data) {
      const span = document.createElement('span')
      span.className = 'ch'
      span.textContent = letter
      fragment.append(span)
    }
    text.replaceWith(fragment)
  }
  root.querySelectorAll('[data-typewriter-key]').forEach((key) => key.classList.add('ch'))
  return Array.from(root.querySelectorAll<HTMLElement>('.ch'))
}
