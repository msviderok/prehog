import { assets, type Assets, type Asset as AssetItem, type RouteAsset } from '@/routeAssets.gen'
import { cn } from 'cn'
import { createMemo, splitProps, type JSX } from 'solid-js'
import { useInteractiveNodeContext } from './interactive-layer/context'

export interface AssetProps<K extends keyof Assets, A extends keyof Assets[K]>
  extends AssetItem<K, A>, JSX.HTMLAttributes<HTMLDivElement> {
  x?: number
  y?: number
  width?: number
  height?: number
  scale?: number
  repeat?: boolean | 'none' | 'x' | 'y' | 'both'
  rotate?: number
  look?: Pick<
    import('./scene-geometry').AssetElement,
    'rotate' | 'skew' | 'stretchY' | 'opacity' | 'blur' | 'hue' | 'sepia' | 'tile' | 'flipX' | 'brightness'
  >
  highlight?: boolean
  depth?: number
  /** Overrides the route image, e.g. for an uploaded itch.io image. */
  image?: RouteAsset
}

export function Asset<K extends keyof Assets, A extends keyof Assets[K]>(componentProps: AssetProps<K, A>) {
  const asset = () => componentProps.image ?? (assets[componentProps.routeId]![componentProps.asset] as RouteAsset)
  const [local, rest] = splitProps(componentProps, [
    'routeId',
    'asset',
    'width',
    'height',
    'scale',
    'x',
    'y',
    'class',
    'repeat',
    'rotate',
    'highlight',
    'depth',
    'style',
    'look',
    'image',
  ])

  const node = useInteractiveNodeContext()
  const isHighlighted = createMemo(() => local.highlight ?? node?.node.collided())

  return (
    <div
      class={cn('asset', local.class)}
      data-x={local.x}
      data-y={local.y}
      data-rotate={local.rotate}
      data-highlight={isHighlighted()}
      data-width={(local.width ?? asset().size.width) * (local.scale ?? 1)}
      data-height={(local.height ?? asset().size.height) * (local.scale ?? 1)}
      style={{
        '--asset-url': `url(${asset().src})`,
        '--asset-repeat':
          local.repeat === true || local.repeat === 'both'
            ? 'repeat'
            : local.repeat === 'x'
              ? 'repeat-x'
              : local.repeat === 'y'
                ? 'repeat-y'
                : 'no-repeat',
        '--asset-size':
          local.look?.tile !== undefined
            ? `${local.look.tile}% auto`
            : local.repeat && local.repeat !== 'none'
              ? 'auto'
              : undefined,
        '--rz': local.look?.rotate === undefined ? undefined : `${local.look.rotate}deg`,
        '--skx': local.look?.skew === undefined ? undefined : `${local.look.skew}deg`,
        '--sy': local.look?.stretchY,
        '--asset-flip-x': local.look?.flipX ? -1 : undefined,
        '--asset-filter':
          (local.look &&
            [
              local.look.blur !== undefined && `blur(${local.look.blur}px)`,
              local.look.hue !== undefined && `hue-rotate(${local.look.hue}deg)`,
              local.look.sepia !== undefined && `sepia(${local.look.sepia})`,
              local.look.brightness !== undefined && `brightness(${local.look.brightness})`,
            ]
              .filter(Boolean)
              .join(' ')) ||
          undefined,
        opacity: local.look?.opacity,
        translate: local.depth === undefined ? undefined : `0 0 ${local.depth}px`,
        ...(typeof local.style === 'object' ? local.style : {}),
      }}
      {...rest}
    />
  )
}
