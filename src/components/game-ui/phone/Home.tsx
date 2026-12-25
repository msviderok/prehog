import { sound } from '@/audio/sound'
import { guest } from '@/lib/guest'
import { SKINS_BY_INDEX } from '@/lib/constants'
import { assets } from '@/routeAssets.gen'
import { StreetMap } from '@/routes/_authed/-components/framing/FramingChrome'
import { framing } from '@/routes/_authed/-components/framing/framing'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useUser } from 'clerk-solidjs-tanstack-start'
import {
  BellIcon,
  BoxIcon,
  GlobeIcon,
  LockIcon,
  MessageSquareIcon,
  UserIcon,
  Volume2Icon,
  VolumeXIcon,
} from 'lucide-solid'
import { Show, splitProps, type ComponentProps, type JSX } from 'solid-js'
import { engine } from '../engine'
import { duo } from './duo'
import { phone } from './phone'
import { useHere } from './useHere'
import { news } from './news'

const IDLE = {
  hog: 'skin_default_idle.png',
  dyno: 'skin_dyno_idle.png',
  robohog: 'skin_robohog_idle.png',
  spidey: 'skin_spidey_idle.png',
  ghost: 'skin_ghost_walk.png',
} as const

function App(
  props: ComponentProps<'button'> & { name: string; label: string; color: string; icon: JSX.Element; ink?: string },
) {
  const [own, rest] = splitProps(props, ['name', 'label', 'color', 'icon', 'ink', 'children'])
  return (
    <button type="button" class="app" data-key={own.name} title={duo.on() ? own.label : undefined} {...rest}>
      <span class="tile" style={{ '--c': own.color, color: own.ink }}>
        {own.icon}
        {own.children}
      </span>
      <span class="label">{own.label}</span>
    </button>
  )
}

/** The apps that the Doo-Oh has at the edge of its screen. */
export function Dock() {
  return (
    <>
      <App
        name="chats"
        label="Chats"
        color="var(--ph-dark-cornflower-blue)"
        ink="var(--ph-pure-white)"
        icon={<MessageSquareIcon aria-hidden="true" />}
        aria-label={
          guest.playing() ? 'Chats. Sign in to unlock.' : news.count() ? `Chats, ${news.count()} new` : undefined
        }
        onClick={() => phone.go({ app: 'chats' })}
      >
        <Show when={guest.playing()}>
          <span class="shut">
            <LockIcon aria-hidden="true" />
          </span>
        </Show>
        <Show when={!guest.playing() && news.count()}>{(count) => <span class="badge">{count()}</span>}</Show>
      </App>
      <App
        name="browser"
        label="Browser"
        color="var(--ph-hedgehog-body)"
        icon={<GlobeIcon aria-hidden="true" />}
        onClick={() => phone.go({ app: 'browser' })}
      />
      <App
        name="ping"
        label="Ping me"
        color="var(--ph-mustard-yellow)"
        icon={<BellIcon aria-hidden="true" />}
        onClick={() => phone.go({ app: 'ping' })}
      />
    </>
  )
}

export function Home() {
  const { player } = useGlobalState()
  const { user } = useUser()
  const { title, stop } = useHere()
  const sheet = () => assets['/_authed/'][IDLE[SKINS_BY_INDEX[player.skin()] ?? 'hog']]

  return (
    <div class="home" data-scroller>
      {/* The first picture of the sheet, standing still. */}
      <div
        class="wallpaper"
        style={{
          'background-image': `url(${sheet().src})`,
          'background-size': `${(sheet().size.width / sheet().size.height) * 100}% 100%`,
        }}
      />
      <button type="button" class="street-button" data-key="map" onClick={() => phone.go({ app: 'map' })}>
        <span class="line">
          {title()}
          <small>{stop()?.name ?? 'Out and about'}</small>
        </span>
        <StreetMap />
      </button>
      <div class="apps">
        <Show when={!duo.on()}>
          <Dock />
        </Show>
        <App
          name="account"
          label={guest.playing() ? 'Sign in' : 'Account'}
          color="var(--notebook-bg)"
          icon={
            <Show when={!guest.playing() && user()?.imageUrl} fallback={<UserIcon aria-hidden="true" />}>
              {(src) => <img src={src()} alt="" />}
            </Show>
          }
          onClick={() => phone.go({ app: 'account' })}
        />
        <App
          name="sound"
          label={sound.on() ? 'Sound on' : 'Sound off'}
          color={sound.on() ? 'var(--ph-soft-green)' : 'var(--ph-grey)'}
          icon={
            <Show when={sound.on()} fallback={<VolumeXIcon aria-hidden="true" />}>
              <Volume2Icon aria-hidden="true" />
            </Show>
          }
          role="switch"
          aria-checked={sound.on()}
          aria-label="Sound"
          onClick={() => sound.set(!sound.on())}
        />
        <Show when={engine.enter()}>
          {(enter) => (
            <App
              name="engine"
              label="Engine"
              color="var(--ph-very-dark-cornflower-blue)"
              ink="var(--ph-mustard-yellow)"
              icon={<BoxIcon aria-hidden="true" />}
              onClick={() => {
                const start = enter()
                phone.close()
                // The editor measures the street, so nothing on it may still be moving.
                framing.coverTo(0, true)
                start()
              }}
            />
          )}
        </Show>
      </div>
    </div>
  )
}
