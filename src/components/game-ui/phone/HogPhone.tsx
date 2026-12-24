import { sound } from '@/audio/sound'
import { guest } from '@/lib/guest'
import { framing, phoneCover } from '@/routes/_authed/-components/framing/framing'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { ChevronLeftIcon, Volume2Icon, VolumeXIcon, XIcon } from 'lucide-solid'
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  lazy,
  Match,
  on,
  onCleanup,
  onMount,
  Show,
  Suspense,
  Switch,
  untrack,
  type JSX,
} from 'solid-js'
import { Dynamic, Portal } from 'solid-js/web'
import '../chrome.css'
import '../windows.css'
import { engine } from '../engine'
import { CallMedia } from '../rtc-panel/CallMedia'
import { Account } from './Account'
import { Camera } from './Camera'
import { Call, CallStrip, FullCall, ReturnBar } from './Call'
import { Chat } from './Chat'
import { Chats } from './Chats'
import { focusOn } from './focus'
import { Home } from './Home'
import { Logo, lookOf, Notch } from './looks'
import { MapApp } from './MapApp'
import { news } from './news'
import { NewsCard, WatchNews } from './NewsCard'
import './phone.css'
import { phone, routeKey, type PhoneRoute } from './phone'
import { Ping } from './Ping'
import { scan } from './scan'
import { usePhoneKeys } from './usePhoneKeys'

/** The sites are big, and most people get to them on foot. */
const Browser = lazy(() => import('./Browser'))

const CALM = '(prefers-reduced-motion: reduce)'
/** Longer than it takes to slide out, see `phone.css`. */
const AWAY_MS = 260
/** Clicks here don't put the phone away. */
const BESIDE = '.hog-phone, .hog-strip, .hog-card, .hog-legend, .open-window, [role="menu"], .device-menu'
/** What scrolls and starts where it was left. Messages start at the end, and the browser remembers it per page. */
const REMEMBERED = '[data-scroller]:not(.messages, .page)'
/** Where the focus starts. Everything else starts on its first control. */
const FIRST: Partial<Record<PhoneRoute['app'], string>> = {
  home: 'chats',
  chat: 'messages',
  call: 'answer',
  browser: 'page',
  ping: 'ping-no',
}

/**
 * All of the game's controls, on the hedgehog's phone. It lies over the right side of the street while the camera makes
 * room, and over the whole screen where that is taller than wide. While it is out the keyboard belongs to it.
 */
export function HogPhone() {
  const { player } = useGlobalState()
  const [root, setRoot] = createSignal<HTMLElement>()
  const [fullCall, setFullCall] = createSignal<HTMLElement>()
  const look = () => lookOf(player.phone())
  usePhoneState()
  usePhoneKeys(root, fullCall)

  return (
    <Portal>
      <div class="hog-dim" aria-hidden="true" />
      <Corner />
      <section
        ref={setRoot}
        class="hog-phone on-paper"
        role="dialog"
        aria-label={look().name}
        data-surface="scenery"
        data-interactive="true"
        data-look={look().id}
        data-out={phone.isOpen() ? '' : undefined}
        inert={!phone.isOpen()}
      >
        <div class="extras" aria-hidden="true">
          <Dynamic component={look().Extras} />
        </div>
        <div class="case">
          <div class="art" aria-hidden="true">
            <Dynamic component={look().Face} />
          </div>
          <div class="glass">
            <Show when={look().id === 'ihog'}>
              <div class="notch">
                <Notch />
              </div>
            </Show>
            <Status />
            <ReturnBar />
            <Screens root={root} />
            <NewsCard onPhone />
          </div>
          <div class="chin">
            <button type="button" class="side" data-key="chin-back" aria-label="Back" onClick={() => phone.back()}>
              <ChevronLeftIcon aria-hidden="true" />
            </button>
            <button
              type="button"
              class="home-key"
              data-key="chin-home"
              aria-label={phone.route().app === 'home' ? 'Back to the street' : 'Home screen'}
              onClick={() => phone.home()}
            >
              <Logo />
            </button>
            <button
              type="button"
              class="side"
              data-key="chin-close"
              aria-label="Put the phone away"
              onClick={() => phone.close()}
            >
              <XIcon aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
      <Legend root={root} />
      <Show when={!guest.playing()}>
        <WatchNews />
        <CallMedia />
        <CallStrip />
        <NewsCard />
        <FullCall ref={setFullCall} />
      </Show>
    </Portal>
  )
}

/** Everything around the phone that has to know about it. */
function usePhoneState() {
  const { player, interaction, gameState } = useGlobalState()
  const html = document.documentElement
  const street = () => document.querySelector<HTMLElement>('[data-game-frame] > main')

  createEffect(() => phone.block(player.isLocked() || interaction.isActive() || engine.isOpen()))
  createEffect(on(gameState.currentScene, () => phone.close(), { defer: true }))
  createEffect(() => scan.busy() && void Browser.preload())

  createEffect(() => {
    const layout = framing.layout()
    const covers = phone.isOpen() && layout?.variant === 'full'
    framing.coverTo(covers ? phoneCover(layout.stage.width, layout.stage.height) : 0, matchMedia(CALM).matches)
  })
  createEffect(() => {
    html.toggleAttribute('data-phone-open', phone.isOpen())
    const main = street()
    if (main) main.inert = phone.hasKeys()
  })

  // A click on the street gives the controls back to the hedgehog, and does nothing else.
  createEffect(() => {
    if (!phone.isOpen()) return
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || (event.target instanceof Element && event.target.closest(BESIDE))) return
      event.preventDefault()
      event.stopPropagation()
      const swallow = (click: MouseEvent) => {
        click.preventDefault()
        click.stopPropagation()
      }
      window.addEventListener('click', swallow, { capture: true, once: true })
      window.addEventListener(
        'pointerup',
        () => setTimeout(() => window.removeEventListener('click', swallow, true), 50),
        { capture: true, once: true },
      )
      phone.close()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    onCleanup(() => window.removeEventListener('pointerdown', onPointerDown, true))
  })

  onCleanup(() => {
    phone.block(true)
    framing.coverTo(0, true)
    html.removeAttribute('data-phone-open')
    const main = street()
    if (main) main.inert = false
  })
}

/** What is on the glass. Only while the phone is out, and until it has slid away. */
function Screens(props: { root: () => HTMLElement | undefined }) {
  const [there, setThere] = createSignal(false)
  const key = createMemo(() => routeKey(phone.route()))

  createEffect(() => {
    if (phone.isOpen()) return void setThere(true)
    const timer = setTimeout(() => setThere(false), AWAY_MS)
    onCleanup(() => clearTimeout(timer))
  })
  createEffect(
    on([phone.isOpen, there, key], ([open, mounted]) => {
      const root = props.root()
      if (!root) return
      if (open && mounted) settle(root, untrack(phone.route))
      // Otherwise Space would press the last button again instead of jumping.
      else if (!open && root.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
    }),
  )

  return (
    <div
      class="screen"
      on:focusin={(event) => {
        const name = (event.target as HTMLElement).dataset.key
        if (name) phone.kept(phone.route()).focus = name
      }}
      on:scroll={{
        capture: true,
        handleEvent({ target }: Event) {
          if (target instanceof HTMLElement && target.matches(REMEMBERED))
            phone.kept(phone.route()).scroll = target.scrollTop
        },
      }}
    >
      <Show when={there() && key()} keyed>
        <Screen route={untrack(phone.route)} />
      </Show>
    </div>
  )
}

/** Puts the focus and the scroll position back. Lists come from the server, so it waits a moment for them. */
function settle(root: HTMLElement, route: PhoneRoute) {
  const { focus = FIRST[route.app], scroll = 0 } = phone.kept(route)
  let held: Element | null = null
  const attempt = () => {
    const active = document.activeElement
    // Somebody moved on in the meantime.
    if (held && active !== held && active !== document.body) return true
    const scroller = root.querySelector<HTMLElement>(REMEMBERED)
    if (scroller && scroll) scroller.scrollTop = scroll
    const found = focusOn(root, focus)
    held = document.activeElement
    return found
  }
  if (attempt()) return
  const observer = new MutationObserver(() => attempt() && stop())
  const timer = setTimeout(stop, 3000)
  function stop() {
    observer.disconnect()
    clearTimeout(timer)
  }
  observer.observe(root.querySelector('.screen')!, { childList: true, subtree: true })
  onCleanup(stop)
}

function Screen(props: { route: PhoneRoute }): JSX.Element {
  const { app } = props.route
  return (
    <Switch>
      <Match when={app === 'home'}>
        <Home />
      </Match>
      <Match when={app === 'chats'}>
        <Chats />
      </Match>
      <Match when={props.route.app === 'chat' && props.route}>{(chat) => <Chat chatId={chat().chatId} />}</Match>
      <Match when={app === 'call'}>
        <Call />
      </Match>
      <Match when={app === 'scan'}>
        <Camera />
      </Match>
      <Match when={props.route.app === 'browser' && props.route}>
        {(browser) => (
          <Suspense>
            <Browser stage={browser().stage} />
          </Suspense>
        )}
      </Match>
      <Match when={app === 'map'}>
        <MapApp />
      </Match>
      <Match when={app === 'ping'}>
        <Ping />
      </Match>
      <Match when={app === 'account'}>
        <Account />
      </Match>
    </Switch>
  )
}

function Status() {
  const time = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const [now, setNow] = createSignal(time())
  createEffect(() => {
    if (!phone.isOpen()) return
    setNow(time())
    const timer = setInterval(() => setNow(time()), 5000)
    onCleanup(() => clearInterval(timer))
  })
  return (
    <div class="status">
      <span>{now()}</span>
      <Show when={sound.on()} fallback={<VolumeXIcon aria-hidden="true" />}>
        <Volume2Icon aria-hidden="true" />
      </Show>
    </div>
  )
}

/** The phone peeks out of the pocket. Tall screens have a button on the console instead. */
function Corner() {
  const { player } = useGlobalState()
  const look = () => lookOf(player.phone())
  const away = () => !phone.available() || phone.hasKeys()
  const count = () => news.count()
  return (
    <Show when={framing.layout()?.frame !== 'deck'}>
      <button
        type="button"
        class="hog-corner"
        data-surface="scenery"
        data-interactive="true"
        data-look={look().id}
        data-away={away() ? '' : undefined}
        inert={away()}
        aria-haspopup="dialog"
        aria-keyshortcuts="Tab P"
        aria-label={count() ? `${look().name}, ${count()} new ${count() > 1 ? 'messages' : 'message'}` : look().name}
        title={`${look().name} (Tab)`}
        onClick={() => phone.open()}
      >
        <span class="top">
          <Show when={look().id === 'ihog'}>
            <Notch stretch />
          </Show>
        </span>
        <kbd aria-hidden="true">Tab</kbd>
        <Show when={count()}>
          <span class="count">{count()}</span>
        </Show>
      </button>
    </Show>
  )
}

/** What the keys do while the phone is out. */
function Legend(props: { root: () => HTMLElement | undefined }) {
  const [at, setAt] = createSignal<'field' | 'messages' | 'other'>('other')
  onMount(() => {
    const root = props.root()
    const look = () => {
      const active = document.activeElement
      setAt(active?.matches('textarea, input') ? 'field' : active?.matches('.messages') ? 'messages' : 'other')
    }
    root?.addEventListener('focusin', look)
    onCleanup(() => root?.removeEventListener('focusin', look))
  })
  const leave = () => ({ keys: ['Esc'], label: phone.depth() > 1 ? 'Back' : 'Put away' })
  const hints = (): { keys: string[]; label: string }[] => {
    if (at() === 'field')
      return [
        { keys: ['Enter'], label: 'Send' },
        { keys: ['Esc'], label: 'Stop typing' },
      ]
    if (at() === 'messages') return [{ keys: ['W', 'S'], label: 'Scroll' }, { keys: ['E'], label: 'Write' }, leave()]
    if (phone.route().app === 'scan') return [leave()]
    return [{ keys: ['W', 'A', 'S', 'D'], label: 'Move' }, { keys: ['E'], label: 'Open' }, leave()]
  }
  return (
    <div class="hog-legend" data-surface="scenery" aria-hidden="true">
      <For each={hints()}>
        {(hint) => (
          <span>
            <For each={hint.keys}>{(key) => <kbd>{key}</kbd>}</For>
            {hint.label}
          </span>
        )}
      </For>
    </div>
  )
}
