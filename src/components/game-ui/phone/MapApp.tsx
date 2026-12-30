import { assets } from '@/routeAssets.gen'
import { StreetMap } from '@/routes/_authed/-components/framing/FramingChrome'
import { MapPinIcon } from 'lucide-solid'
import { For, Show, type ParentProps } from 'solid-js'
import { TitleBar } from './parts'
import { phone } from './phone'
import { isStageWithCode, type Stop } from './places'
import { scanned } from './scanned'
import { useHere } from './useHere'

/** The street with a list of what there is on it. */
export function MapApp() {
  const { title, stops, stop } = useHere()
  return (
    <>
      <TitleBar title={title()} />
      <div class="whole-street">
        <StreetMap />
      </div>
      <div
        class="list"
        data-scroller
        tabindex={stops().some(({ key }) => scanned.has(key)) ? undefined : 0}
        data-key="places"
      >
        <For each={stops()}>{(each) => <Place stop={each} here={stop()?.key === each.key} />}</For>
      </div>
    </>
  )
}

function Place(props: { stop: Stop; here: boolean }) {
  const { key, name } = props.stop
  const stage = isStageWithCode(key) ? key : undefined
  return (
    <Show when={stage && scanned.has(stage) && stage} fallback={<div class="row">{<Inside {...props} />}</div>}>
      {(id) => (
        <button type="button" class="row" data-key={key} onClick={() => phone.go({ app: 'browser', stage: id() })}>
          <Inside {...props} />
        </button>
      )}
    </Show>
  )

  function Inside(inner: ParentProps<{ here: boolean }>) {
    return (
      <>
        <span class="pic">
          <Show when={stage} fallback={<MapPinIcon aria-hidden="true" />}>
            {(id) => <img alt="" src={assets['/_authed/experience/'][`${id()}.png`].src} />}
          </Show>
        </span>
        <span class="name">{name}</span>
        <Show when={inner.here}>
          <span class="new">You are here</span>
        </Show>
        <Show when={stage}>
          <span class="preview">{scanned.has(key) ? 'Scanned' : 'Not scanned yet'}</span>
        </Show>
      </>
    )
  }
}
