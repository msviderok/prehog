import { Prose } from '@/components/Prose'
import { KeycapButton } from '@/components/ui/button'
import { CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import { PopoverDescription, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipArrow,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { api } from '@/convex/api'
import { HAT_INDEX, HATS_BY_INDEX, SKIN_INDEX, SKINS_BY_INDEX } from '@/lib/constants'
import { useSingleFlightMutation } from '@/lib/useSingleFlightMutation'
import { assets } from '@/routeAssets.gen'
import { Asset } from '@/routes/_authed/-components/Asset'
import * as Scene from '@/routes/_authed/-components/Scene'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { InfoIcon } from 'lucide-solid'
import { animate, animateView } from 'motion'
import { batch, createMemo, onCleanup, onMount, Show } from 'solid-js'
import { useGlobalState } from '../-components/GlobalStateContext'

const SCALE = 1.475
const MARKER_Y = 94
const HATS = Object.values(HAT_INDEX) as number[]
const SKINS = Object.values(SKIN_INDEX) as number[]

export function Scenery() {
  const { interaction } = useGlobalState()
  return (
    <Scene.Elements>
      <InteractiveNode.Root id="intro">
        <InteractiveNode.Asset routeId="/_authed/main/" asset="experience.png" x={8} y={51.8} scale={SCALE} />
        <InteractiveNode.Marker.Root x={6} y={MARKER_Y} />

        <InteractiveNode.Popover anchorX={10} anchorY={50} positionerProps={{ side: 'top', align: 'end' }}>
          <PopoverHeader>
            <PopoverTitle>Hawg</PopoverTitle>
            <Separator />
          </PopoverHeader>
          <PopoverDescription>
            <Prose>
              <p>Hey there, welcome! I'm Hawg.</p>
              <p>Would you like me to give you a tour of this place or do you wanna wonder on your own?</p>
            </Prose>
          </PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="experience">
        <InteractiveNode.Preload.Route route="tour" />
        <InteractiveNode.Asset
          routeId="/_authed/main/"
          asset="intro.png"
          x={12.48}
          y={-0.1}
          scale={SCALE}
          class="group"
        >
          <Asset
            routeId="/_authed/main/"
            asset="sign.png"
            x={0}
            y={15}
            scale={SCALE}
            width={assets['/_authed/main/']['intro.png'].size.width * 0.5}
            class={cn(`
              z-1 origin-bottom transition-transform
              [--pp:500px] [--rx:30deg] [--tz:100px] [--dtx:calc(var(--scene-tx)*-1+50%)]
              group-data-open:[--sy:1.3]
              group-data-open:[--rx:0deg]
              group-data-open:after:bg-black
            `)}
          >
            <span
              class={cn(`
              game-transform transition-transform overlay z-1 comic text-[70px] flex items-center justify-center tracking-[0.15em]
              group-data-open:[--sy:0.8]
              group-data-open:text-ph-mustard-yellow
              group-data-open:comic-shadow-black
              group-data-open:animate-blink-neon-sign
            `)}
            >
              Experience
            </span>
          </Asset>
        </InteractiveNode.Asset>

        <InteractiveNode.Marker.Root x={15.9} y={MARKER_Y}>
          <InteractiveNode.Marker.Pill goTo="tour" label="Explore" offsetX={0.1} offsetY={-43} />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover anchorX={21.5} anchorY={80} positionerProps={{ side: 'bottom', align: 'center' }}>
          <PopoverHeader>
            <PopoverTitle>Experience</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>
            <span>Here you can take a </span>
            <Tooltip>
              <TooltipTrigger render="span" class="text-ph-dark-cornflower-blue flex gap-1">
                walkthrour <InfoIcon class="size-3.5" />
              </TooltipTrigger>
              <TooltipPortal>
                <TooltipPositioner side="top">
                  <TooltipPopup>
                    <TooltipArrow />
                    <p>
                      It's <span class="italic underline">walkthrough</span> +{' '}
                      <span class="italic underline">tour</span>, get it? You get it, right?..
                    </p>
                  </TooltipPopup>
                </TooltipPositioner>
              </TooltipPortal>
            </Tooltip>{' '}
            <span>of my professional experience.</span>
          </PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      *
      <InteractiveNode.Root id="wardrobe">
        <InteractiveNode.Preload.Asset routeId="/_authed/" asset="skin_dyno_idle.png" />
        <InteractiveNode.Preload.Asset routeId="/_authed/" asset="skin_dyno_walk.png" />

        <InteractiveNode.Asset
          routeId="/_authed/main/"
          asset="building_3.png"
          x={24.73}
          y={-0.1}
          scale={SCALE}
          class="z-[-2]"
        />

        <InteractiveNode.Marker.Root x={29.5} y={MARKER_Y}>
          <InteractiveNode.Marker.Pill
            offsetY={-30}
            offsetX={-1.5}
            label="Explore"
            hotkey="E"
            onInteract={() => interaction.start({ type: 'marker-enter', nodeId: 'wardrobe', isDrama: false })}
          />
          <InteractiveNode.Marker.Pill
            offsetY={-30}
            offsetX={1.5}
            label={
              <p>
                Explore <span class="italic font-light">Dramatically</span>
              </p>
            }
            hotkey="Shift+[KeyE]"
            onInteract={() => interaction.start({ type: 'marker-enter', nodeId: 'wardrobe', isDrama: true })}
          />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover anchorX={30} anchorY={34} positionerProps={{ side: 'top', align: 'center' }}>
          <PopoverHeader>
            <PopoverTitle>Wardrobe</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>You can change your clothes here – free of charge!</PopoverDescription>
        </InteractiveNode.Popover>

        <InteractiveNode.Dialog>
          <WardrobeCarousel />
        </InteractiveNode.Dialog>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="pet">
        <InteractiveNode.Asset
          routeId="/_authed/main/"
          asset="pet.png"
          x={40}
          y={51.5}
          scale={SCALE}
          class="[--ry:180deg]"
        />
        <InteractiveNode.Marker.Root x={38} y={MARKER_Y} />

        <InteractiveNode.Popover anchorX={40.6} anchorY={53} positionerProps={{ side: 'top', align: 'end' }}>
          <PopoverHeader>
            <PopoverTitle>Personal Projects</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>
            d This should list all of my (a single one lol) personal projects to show-off.
          </PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="application">
        <InteractiveNode.Preload.Route route="application" />
        <InteractiveNode.Asset routeId="/_authed/main/" asset="application.png" x={43.1} y={-0.1} scale={SCALE} />

        <InteractiveNode.Marker.Root x={47} y={MARKER_Y}>
          <InteractiveNode.Marker.Pill offsetX={5.5} offsetY={-22.2} label="Explore" goTo="application" />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover anchorX={54} anchorY={80} positionerProps={{ side: 'bottom', align: 'end' }}>
          <PopoverHeader>
            <PopoverTitle>My Job Application for PostHog</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>This is my job application for the Posthog Product engineer position.</PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="wardrobe2">
        <InteractiveNode.Asset
          routeId="/_authed/main/"
          asset="building_5.png"
          x={54.12}
          y={0.1}
          scale={SCALE}
          class="z-[-2]"
        />
        <InteractiveNode.Marker.Root x={60} y={MARKER_Y} />

        <InteractiveNode.Popover anchorX={55} anchorY={46} positionerProps={{}}>
          <PopoverHeader>
            <PopoverTitle>Wardrobe</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>You can change your clothes here – free of charge!</PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="drawboard">
        <InteractiveNode.Asset routeId="/_authed/main/" asset="building_1.png" x={63.35} y={-0.1} scale={SCALE} />
        <InteractiveNode.Marker.Root x={65} y={MARKER_Y} />

        <InteractiveNode.Popover anchorX={65} anchorY={46} positionerProps={{}}>
          <PopoverHeader>
            <PopoverTitle>Drawboard</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>
            I would expect you to be able to draw some random stuff over here, y'know
          </PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="personal">
        <InteractiveNode.Preload.Route route="personal" />
        <InteractiveNode.Asset x={74.46} y={-0.3} scale={SCALE} routeId="/_authed/main/" asset="personal.png" />

        <InteractiveNode.Marker.Root x={77.8} y={MARKER_Y}>
          <InteractiveNode.Marker.Pill onInteract={() => {}} label="Interact" />
        </InteractiveNode.Marker.Root>

        <InteractiveNode.Popover anchorX={83} anchorY={48} positionerProps={{ side: 'right', align: 'end' }}>
          <PopoverHeader>
            <PopoverTitle>Personal Stuff</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>Here you can get to know me better.</PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="temp1">
        <InteractiveNode.Asset x={82} y={46} scale={SCALE} routeId="/_authed/main/" asset="temp1_with_table.png" />
        <InteractiveNode.Marker.Root x={82} y={MARKER_Y} />

        <InteractiveNode.Popover anchorX={82.4} anchorY={58.58} positionerProps={{ side: 'left', align: 'end' }}>
          <span>hey, yo</span>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="temp2">
        <InteractiveNode.Asset x={86.44} y={43.2} scale={SCALE} routeId="/_authed/main/" asset="temp2.png" />
        <InteractiveNode.Marker.Root x={86} y={MARKER_Y} />

        <InteractiveNode.Popover anchorX={87.3} anchorY={60} positionerProps={{ side: 'left', align: 'end' }}>
          <span>wassup, homie</span>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <InteractiveNode.Root id="last-door">
        <InteractiveNode.Marker.Root x={95} y={MARKER_Y} />

        <InteractiveNode.Popover anchorX={95} anchorY={46} positionerProps={{}}>
          <PopoverHeader>
            <PopoverTitle>This is the end, my friend.</PopoverTitle>
          </PopoverHeader>
          <PopoverDescription>You can proceed with your life</PopoverDescription>
        </InteractiveNode.Popover>
      </InteractiveNode.Root>
      <Scene.Players />
    </Scene.Elements>
  )
}

function WardrobeCarousel() {
  let playerHostRef!: HTMLDivElement
  const { interaction, player } = useGlobalState()
  const updateVisuals = useSingleFlightMutation(api.gameState.updateVisuals)
  const hats = createMemo(() => (player.isAdmin() ? HATS : HATS.filter((i) => i !== HAT_INDEX.admin)))
  const initialData = { hat: player.hat(), skin: player.skin() }

  onMount(() => {
    const springAnim = { type: 'spring', duration: 0.2, damping: 25, stiffness: 300 } as const
    player.__gameloop.lastPosition = { tx: player.__gameloop.tx }
    animate(player.ref!, { '--tx': 0, '--ty': 0 }, springAnim)

    animateView(() => {
      interaction.setHostRef(playerHostRef)
    })

    onCleanup(() => {
      animateView(() => {
        interaction.setHostRef(player.renderedSlotRef())
      })
      animate(
        player.ref!,
        { '--tx': `${Math.round(player.__gameloop.tx)}`, '--ty': 'var(--player-y-on-scene)' },
        springAnim,
      )
    })
  })

  return (
    <>
      <div data-carousels>
        <Carousel
          class="absolute inset-0 size-full"
          orientation="vertical"
          variant="bare"
          list={SKINS}
          opts={() => ({ align: 'start' })}
          value={player.skin()!}
          onValueChange={player.setSkin}
        >
          <CarouselContent>
            {(skin) => (
              <CarouselItem value={skin()} class="basis-full">
                <CardContent class="size-full">
                  <div class="relative size-full">
                    <div
                      class="player animate-none [--tx:0] [--ty:0] left-1/2 top-1/2 [--original-player-width:100%]"
                      data-action="idle"
                      data-skin={SKINS_BY_INDEX[skin()]}
                    />
                  </div>
                </CardContent>
                <CardFooter class="border-none absolute basis-[inherit] top-4 left-1/2 flex -translate-x-1/2">
                  <CardTitle class="flex justify-center text-lg capitalize text-ph-mustard-yellow comic">
                    {SKINS_BY_INDEX[skin()]}
                  </CardTitle>
                </CardFooter>
              </CarouselItem>
            )}
          </CarouselContent>

          <div class="flex items-center">
            <CarouselPrevious variant="freemove" class="" />
            <CarouselNext />
          </div>
        </Carousel>
        <Carousel
          class="absolute inset-0 size-full"
          orientation="horizontal"
          variant="bare"
          list={hats()}
          opts={() => ({ align: 'start' })}
          value={player.hat()!}
          onValueChange={player.setHat}
        >
          <CarouselContent>
            {(hat) => (
              <CarouselItem value={hat()} class="basis-full border-ph-dark-cornflower-blue">
                <CardHeader class="border-none absolute w-full top-0">
                  <CardTitle class="flex justify-center text-3xl capitalize text-ph-mustard-yellow comic">
                    {HATS_BY_INDEX[hat()]}
                  </CardTitle>
                </CardHeader>
                <CardContent class="size-full">
                  <div class="relative h-full aspect-square mx-auto @container">
                    <div class="hat [--original-player-width:100%]" data-hat={hat()} />
                  </div>
                </CardContent>
              </CarouselItem>
            )}
          </CarouselContent>

          <CarouselPrevious />
          <CarouselNext />
        </Carousel>

        <KeycapButton.Keycap
          size="lg"
          hotkey="Enter"
          class="flex-1 px-8"
          onPress={() => {
            batch(() => {
              void updateVisuals.mutate({ hat: player.hat()!, skin: player.skin()! })
              interaction.finish('confirm')
            })
          }}
        >
          <span class="text-base absolute bottom-0">to confirm</span>
        </KeycapButton.Keycap>

        <KeycapButton.Keycap
          size="lg"
          hotkey="Escape"
          label="Esc"
          class="flex-1 px-8"
          onPress={() => {
            batch(() => {
              if (initialData.hat != null) player.setHat(initialData.hat)
              player.setSkin(initialData.skin)
              interaction.finish('cancel')
            })
          }}
        >
          <span class="text-base absolute bottom-0">to discard</span>
        </KeycapButton.Keycap>
      </div>

      <div data-player ref={playerHostRef} class="absolute bottom-0 right-0 -translate-x-1/2 -translate-y-1/2" />
    </>
  )
}
