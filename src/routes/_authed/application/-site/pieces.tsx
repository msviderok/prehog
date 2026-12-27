import { For, Index, onMount, Show, type JSX } from 'solid-js'
import { assets, type RouteAsset } from '@/routeAssets.gen'
import { PlacardText } from '../../-components/encounter-ui/Helper'
import { OutlineLines } from '../../-components/encounter-ui/Limelight'
import type { AssetElement } from '../../-components/scene-geometry'
import type { Behaviour } from '../../-components/sceneRegistry'
import { CUTS, TOWER, type CutName } from './cuts'
import { useSite, type Spot } from './site'

const catalog: Record<string, Record<string, RouteAsset>> = assets

type Place = { left?: number; top?: number }

/** One cut, `left` and `top` in scene px. */
function Picture(props: { cut: CutName; scale: number } & Place) {
  const cut = () => CUTS[props.cut]
  const box = () => cut().box as [number, number, number, number]
  return (
    <i
      class="site-cut"
      style={{
        left: `${props.left ?? 0}px`,
        top: `${props.top ?? 0}px`,
        width: `${(box()[2] - box()[0]) * props.scale}px`,
        height: `${(box()[3] - box()[1]) * props.scale}px`,
        'background-image': `url(${catalog[cut().routeId]?.[cut().asset]?.src})`,
        'background-size': `${cut().size[0]! * props.scale}px ${cut().size[1]! * props.scale}px`,
        'background-position': `${-box()[0] * props.scale}px ${-box()[1] * props.scale}px`,
        'clip-path':
          cut().clip &&
          `polygon(${cut()
            .clip!.map(([x, y]) => `${(x! - box()[0]) * props.scale}px ${(y! - box()[1]) * props.scale}px`)
            .join(',')})`,
      }}
    />
  )
}

/** The light around it, behind the picture. */
function Edge(props: { cut: CutName; scale: number; on: boolean } & Place) {
  const box = () => CUTS[props.cut].box as [number, number, number, number]
  return (
    <svg
      class="site-edge"
      style={{
        left: `${props.left ?? 0}px`,
        top: `${props.top ?? 0}px`,
        width: `${(box()[2] - box()[0]) * props.scale}px`,
        height: `${(box()[3] - box()[1]) * props.scale}px`,
      }}
      viewBox={`${box()[0]} ${box()[1]} ${box()[2] - box()[0]} ${box()[3] - box()[1]}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <OutlineLines d={CUTS[props.cut].outline} scale={props.scale} on={props.on} />
    </svg>
  )
}

/** The part of the picture that is painted. It moves and hops inside of the element, which stays where it is. */
function Body(props: { element: AssetElement; cut: CutName; life?: string; children: JSX.Element }) {
  const site = useSite()
  const [x0, y0, x1, y1] = CUTS[props.cut].box as [number, number, number, number]
  let body!: HTMLDivElement
  onMount(() => site.register(props.element.id, body))
  const { scale, flipX } = props.element
  return (
    <div
      ref={body}
      class="site-body"
      data-layout-body=""
      data-life={props.life}
      style={{
        left: `${(flipX ? CUTS[props.cut].size[0]! - x1 : x0) * scale}px`,
        top: `${y0 * scale}px`,
        width: `${(x1 - x0) * scale}px`,
        height: `${(y1 - y0) * scale}px`,
      }}
    >
      <div class="site-flip" data-flip={flipX ? '' : undefined}>
        {props.children}
      </div>
    </div>
  )
}

type PartsProps = { element: AssetElement; active: boolean }

/** Instead of the whole picture. Not `none`: as a mask that hides nothing, and the highlight would fill the element. */
const NOTHING = { '--asset-url': 'linear-gradient(transparent, transparent)' }

const piece = (cut: CutName, encounter?: Spot, life?: string): Behaviour => ({
  encounter,
  light: 'bright',
  // The element only says where it is. What is painted of the picture is below.
  style: NOTHING,
  parts: (props: PartsProps) => {
    const site = useSite()
    return (
      <Body element={props.element} cut={cut} life={life}>
        <Edge cut={cut} scale={props.element.scale} on={props.active} />
        <Picture cut={cut} scale={props.element.scale} />
        <Show when={site.tags.get(props.element.id)}>{(tag) => <b class="site-tag">{tag()}</b>}</Show>
        <Show when={cut === 'placard'}>
          <PlacardText lines={site.words()} />
        </Show>
      </Body>
    )
  },
})

const TOP = CUTS.truck_body.box[1]!
/** The rear wheel is mostly behind the body of the truck. */
const REAR = 'polygon(0 0, 24.5% 0, 24.5% 57%, 42% 74%, 100% 74%, 100% 100%, 0 100%)'

/** Every part has its own edge of light: the fork goes up and down, and it is not always loaded. */
function Truck(props: PartsProps) {
  const site = useSite()
  const { scale } = props.element
  const place = (cut: CutName) => ({
    cut,
    scale,
    left: CUTS[cut].box[0]! * scale,
    top: (CUTS[cut].box[1]! - TOP) * scale,
  })
  const load = () => (site.loaded() ? 'truck_fork' : 'fork_bare')
  const Wheel = (wheel: { x: number; y: number; clip?: string }) => (
    <div
      class="site-wheel"
      style={{
        left: `${(wheel.x - 98) * scale}px`,
        top: `${(wheel.y - 98.5 - TOP) * scale}px`,
        width: `${196 * scale}px`,
        height: `${197 * scale}px`,
        'clip-path': wheel.clip,
      }}
    >
      <Picture cut="wheel" scale={scale} />
    </div>
  )
  return (
    <Body element={props.element} cut="truck_body" life="motor">
      <Edge {...place('truck_body')} on={props.active} />
      <div class="site-fork">
        <Edge {...place(load())} on={props.active} />
        <Picture {...place(load())} />
      </div>
      <Picture {...place('truck_body')} />
      <Picture cut="mast_cap" scale={scale} left={874 * scale} top={(78 - TOP) * scale} />
      <Wheel x={872} y={825} />
      <Wheel x={133} y={815} clip={REAR} />
    </Body>
  )
}

const STOREYS = [{ label: 'Values' }, { label: 'How I work' }, { label: 'Must-haves', cone: true }]

/** The scaffold in floors, as high as there are answers. */
function Tower(props: PartsProps) {
  const site = useSite()
  let body!: HTMLDivElement
  onMount(() => site.register(props.element.id, body))
  const s = TOWER.scale
  const floors = () => [
    { cut: 'legs' as const, bottom: 0, label: 'My application', id: 'legs', cone: false },
    ...STOREYS.slice(0, site.storeys()).map(({ label, cone = false }, index) => ({
      cut: 'storey' as const,
      bottom: TOWER.legs + TOWER.storey * index,
      label,
      id: String(index),
      cone,
    })),
  ]
  const cap = () => TOWER.legs + TOWER.storey * site.storeys()
  const height = (cut: CutName) => CUTS[cut].box[3]! - CUTS[cut].box[1]!
  const Floor = (floor: { cut: CutName; bottom: number; id: string; children?: JSX.Element }) => (
    <div
      class="site-storey"
      data-storey={floor.id}
      style={{ bottom: `${floor.bottom * s}px`, height: `${height(floor.cut) * s}px` }}
    >
      {floor.children}
    </div>
  )
  return (
    <div ref={body} class="site-body site-tower" style={{ width: `${TOWER.width * s}px`, height: '100%' }}>
      {/* The light is behind all floors, so the seams between them don't show. */}
      <Index each={[...floors().map(({ cut, bottom }) => ({ cut, bottom })), { cut: 'cap' as const, bottom: cap() }]}>
        {(floor) => (
          <div
            class="site-storey"
            style={{ bottom: `${floor().bottom * s}px`, height: `${height(floor().cut) * s}px` }}
          >
            <Edge cut={floor().cut} scale={s} on={props.active} />
          </div>
        )}
      </Index>
      <Index each={floors()}>
        {(floor) => (
          <Floor cut={floor().cut} bottom={floor().bottom} id={floor().id}>
            <Picture cut={floor().cut} scale={s} />
            <span
              class="site-sign"
              style={{
                width: `${186 * s}px`,
                height: `${34 * s}px`,
                top: `${((floor().cut === 'legs' ? 84 : TOWER.storey) * 0.56 - 13) * s}px`,
                'font-size': `${15.5 * s}px`,
                'background-image': `url(${catalog[CUTS.pillar.routeId]?.[CUTS.pillar.asset]?.src})`,
              }}
            >
              <b>{floor().label}</b>
            </span>
            <Show when={floor().cone}>
              <Picture cut="cone" scale={0.36 * s} left={150 * s} top={-47 * s} />
            </Show>
          </Floor>
        )}
      </Index>
      <Floor cut="cap" bottom={cap()} id="cap">
        <Picture cut="cap" scale={s} />
      </Floor>
    </div>
  )
}

/** The crate the player takes to somebody. It hangs on to the player, wherever they go. */
export function Carried() {
  const site = useSite()
  return (
    <For each={site.carried() ? [site.carried()] : []}>
      {(label) => (
        <div class="site-carried">
          <Picture cut="crate" scale={0.62} />
          <b class="site-tag">{label}</b>
        </div>
      )}
    </For>
  )
}

const gifts = ['gate', 'dig', 'truck', 'office', 'meeting', 'crane'] as const

export const pieces: Record<string, Behaviour> = {
  'cut:platform_l': piece('platform_l'),
  'cut:platform_r': piece('platform_r'),
  'cut:plank_hog': piece('plank_hog'),
  'cut:waver': piece('waver', 'gate'),
  'cut:barrier': piece('barrier', 'plot'),
  'cut:placard': piece('placard', 'sign'),
  'cut:drill': piece('drill', 'dig', 'drill'),
  'cut:cone': piece('cone'),
  'cut:kick-cone': piece('cone'),
  'cut:mound': piece('mound'),
  'cut:dig-spot': piece('mound', 'spot'),
  'cut:pile': piece('pile', 'pile'),
  'cut:hoist': piece('hoist', 'crane'),
  'cut:wheel': piece('wheel'),
  'cut:back_hog': piece('back_hog', 'meeting'),
  'cut:foreman': piece('foreman', 'office'),
  'cut:ladder': piece('ladder', 'tower'),
  'cut:tower': { encounter: 'tower', light: 'bright', style: NOTHING, parts: Tower },
  'cut:truck_body': { encounter: 'truck', light: 'bright', style: NOTHING, parts: Truck },
  ...Object.fromEntries(gifts.map((spot) => [`cut:crate@${spot}`, piece('crate', spot)])),
}
