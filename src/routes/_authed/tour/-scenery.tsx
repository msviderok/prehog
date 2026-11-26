import { Prose } from '@/components/Prose'
import { KeycapButton } from '@/components/ui/button'
import { CardCaption, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DialogHeader } from '@/components/ui/dialog'
import { PopoverDescription, PopoverFooter, PopoverHeader, PopoverTitle } from '@/components/ui/popover'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import * as Scene from '@/routes/_authed/-components/Scene'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { createSignal, onMount } from 'solid-js'
import { Asset } from '../-components/Asset'
import { useGlobalState } from '../-components/GlobalStateContext'
import { Separator } from '@/components/ui/separator'
import { Link } from '@tanstack/solid-router'
import { Motion } from 'solid-motionone'
import { ExternalLinkIcon, Link2Icon, LinkIcon } from 'lucide-solid'
import { StageDialog } from './-StageDialog';

const MARKER_Y = 90
const POPOVER_Y = MARKER_Y - 18
const SCALE = 1.5

export function Scenery() {
  return (
    <>
      <Scene.Background.Bare class="-z-1">
        <Asset routeId="/_authed/tour/" asset="Plaster_08-256x256.png" repeat class="size-full opacity-70" />
        <Asset
          routeId="/_authed/tour/"
          asset="Wood_13-256x256.png"
          repeat
          class="top-[unset] bottom-0 h-60 w-full brightness-60 hue-rotate-120"
        />
        <Asset
          routeId="/_authed/tour/"
          asset="Dirt_05-128x128.png"
          repeat
          class="top-[unset] bottom-0 h-60 w-full opacity-50"
        />
        <Asset
          routeId="/_authed/application/"
          asset="pilar.png"
          class="top-[unset] bottom-55 -left-10 w-250 opacity-70 hue-rotate-335"
        />
        <Asset
          routeId="/_authed/application/"
          asset="pilar.png"
          class="top-[unset] -right-10 bottom-55 left-[unset] w-250 opacity-70 hue-rotate-335"
        />

        <Asset routeId="/_authed/tour/" asset="evolution.png" class="absolute-center-x brightness-70" />

        <div class="absolute top-10 left-20 translate-x-(--scene-tx)">
          <Prose class="max-w-200 text-3xl text-ph-light-beige">
            <p class="text-[6rem] comic">Experience</p>
            <p class="">
              So here is my journey. Feel free to roam around to check out my evolution from being a PHP dev working to
              whatever I am today.
            </p>
          </Prose>
        </div>
      </Scene.Background.Bare>

      <Scene.Elements>
        <Scene.Players />

        <InteractiveNode.Root id="door">
          <InteractiveNode.Preload.Route route="main" />
          <InteractiveNode.Marker.Root x={3} y={MARKER_Y}>
            <InteractiveNode.Marker.Pill label="Go back" goTo="main" />
          </InteractiveNode.Marker.Root>
        </InteractiveNode.Root>

        <Stage1 />

        <InteractiveNode.Root id="stage2">
          <InteractiveNode.Asset routeId="/_authed/tour/" asset="stage2.png" x={31.5} y={25}>
            <Asset
              routeId="/_authed/tour/"
              asset="shadow.png"
              x={0}
              y={35}
              class="brightness-70 [--tx:0]"
              highlight={false}
            />
          </InteractiveNode.Asset>
          <InteractiveNode.Marker.Root x={34.5} y={MARKER_Y} />

          <InteractiveNode.Popover
            anchorX={34.5}
            anchorY={POPOVER_Y}
            positionerProps={{ side: 'top', align: 'center' }}
          >
            <PopoverHeader>
              <PopoverTitle>Stage 2</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>
              This is stage 2 of my experience. Probably should tell smth about my post-PettersonApps era.
            </PopoverDescription>
          </InteractiveNode.Popover>

          <Period class="top-[70%] left-[34.1%]" from={2019} />
        </InteractiveNode.Root>

        <InteractiveNode.Root id="stage3">
          <InteractiveNode.Asset routeId="/_authed/tour/" asset="stage3.png" x={46} y={20}>
            <Asset
              routeId="/_authed/tour/"
              asset="shadow.png"
              x={0}
              y={40}
              class="brightness-70 [--tx:60px]"
              highlight={false}
            />
          </InteractiveNode.Asset>
          <InteractiveNode.Marker.Root x={50} y={MARKER_Y} />

          <InteractiveNode.Popover anchorX={50} anchorY={POPOVER_Y} positionerProps={{ side: 'top', align: 'center' }}>
            <PopoverHeader>
              <PopoverTitle>Stage 3</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>
              This is stage 3 of my experience. The whole OverlayAnalytics journey begins...
            </PopoverDescription>
          </InteractiveNode.Popover>

          <Period class="top-[70%] left-[49.55%]" from={2021} />
        </InteractiveNode.Root>

        <InteractiveNode.Root id="stage4">
          <InteractiveNode.Asset routeId="/_authed/tour/" asset="stage4.png" x={61.5} y={20}>
            <Asset
              routeId="/_authed/tour/"
              asset="shadow.png"
              x={0}
              y={40}
              class="brightness-70 [--tx:60px]"
              highlight={false}
            />
          </InteractiveNode.Asset>
          <InteractiveNode.Marker.Root x={65.4} y={MARKER_Y} />

          <InteractiveNode.Popover
            anchorX={65.4}
            anchorY={POPOVER_Y}
            positionerProps={{ side: 'top', align: 'center' }}
          >
            <PopoverHeader>
              <PopoverTitle>Stage 4</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>
              This is stage 4 of my experience. Valora and everything afterwards like Base UI should be described here.
            </PopoverDescription>
          </InteractiveNode.Popover>

          <Period class="top-[70%] left-[64.9%]" from={2024} />
        </InteractiveNode.Root>

        <InteractiveNode.Root id="stage5">
          <InteractiveNode.Asset routeId="/_authed/tour/" asset="stage4.png" x={75} y={20}>
            <Asset
              routeId="/_authed/tour/"
              asset="shadow.png"
              x={0}
              y={40}
              class="brightness-70 [--tx:60px]"
              highlight={false}
            />
          </InteractiveNode.Asset>
          <InteractiveNode.Marker.Root x={80.8} y={MARKER_Y} />

          <InteractiveNode.Popover
            anchorX={80.8}
            anchorY={POPOVER_Y}
            positionerProps={{ side: 'top', align: 'center' }}
          >
            <PopoverHeader>
              <PopoverTitle>Stage 5</PopoverTitle>
            </PopoverHeader>
            <PopoverDescription>
              This is stage 5 of my experience. What do I imagine for myself in PostHog?
            </PopoverDescription>
          </InteractiveNode.Popover>
          <Period class="top-[70%] left-[79.9%]" from={2025} to="- ..." />
        </InteractiveNode.Root>
      </Scene.Elements>
    </>
  )
}

function Stage1() {
  const { player, gameState, interaction } = useGlobalState()
  let assetContainerRef!: HTMLDivElement
  let dialogContainerRef!: HTMLDivElement

  onMount(() => {
    player.setLocked(true)
    interaction.start({
      type: 'dialog',
      nodeId: 'stage1',
      onStart: () => {
        document.startViewTransition({
          types: ['tour-stage1'],
          update: () => {
            // gameState.scene().nodes.slots['stage1']?.asset?.setContainerRef(dialogContainerRef)
          },
        })
      },
      onFinish: () => {
        document.startViewTransition({
          types: ['tour-stage1'],
          update: () => {
            // gameState.scene().nodes.slots['stage1']?.asset?.setContainerRef(assetContainerRef)
          },
        })
      },
    })
  })
  return (
    <InteractiveNode.Root id="stage1">
      <Period class="top-[70%] left-[19.6%]" from={2016} />
      <InteractiveNode.Marker.Root x={20} y={MARKER_Y} />

      <InteractiveNode.Asset
        routeId="/_authed/tour/"
        asset="stage1.png"
        x={18}
        y={30}
        class="[view-transition-name:stage1]"
      >
        <Asset
          routeId="/_authed/tour/"
          asset="shadow.png"
          x={0}
          y={30}
          class="brightness-70 [--tx:0] [view-transition-name:stage1-shadow]"
          highlight={false}
        />
      </InteractiveNode.Asset>

      <InteractiveNode.Popover
        anchorX={22}
        anchorY={POPOVER_Y}
        positionerProps={{
          side: 'right',
          align: 'start',
          class: 'max-w-100',
          collisionAvoidance: { fallbackAxisSide: 'none', align: 'none', side: 'none' },
        }}
      >
        <PopoverHeader>
          <PopoverTitle class="italic">The Journey Begins</PopoverTitle>
        </PopoverHeader>{' '}
        <PopoverDescription class="text-base text-blue-200" render={{ component: Prose }}>
          <p>It is spring of 2016.</p>
          <p>I'm at the end of my second year of uni and I land my first ever programming job!</p>
        </PopoverDescription>
        <PopoverFooter>
          <KeycapButton.Container>
            <KeycapButton.Keycap
              size="sm"
              disabled={interaction.isActive()}
              onPress={() => {
                interaction.start({
                  type: 'dialog',
                  nodeId: 'stage1',
                  onStart: () => {
                    document.startViewTransition({
                      types: ['tour-stage1'],
                      update: () => {
                        // gameState.scene().nodes.slots['stage1']?.asset?.setContainerRef(dialogContainerRef)
                      },
                    })
                  },
                  onFinish: () => {
                    document.startViewTransition({
                      types: ['tour-stage1'],
                      update: () => {
                        // gameState.scene().nodes.slots['stage1']?.asset?.setContainerRef(assetContainerRef)
                      },
                    })
                  },
                })
              }}
            />
            <KeycapButton.Label>Tell me more!</KeycapButton.Label>
          </KeycapButton.Container>
        </PopoverFooter>
      </InteractiveNode.Popover>

      <StageDialog
        items={[{
        
      }]}
      />

      <InteractiveNode.Dialog>
        <Tabs>
          {/*<div ref={dialogContainerRef} class="size-100" />*/}

          <DialogHeader>
            <TabsList>
              <TabsTrigger value="yedynka">Yedynka</TabsTrigger>
              <TabsTrigger value="pa">PettersonApps</TabsTrigger>
            </TabsList>
          </DialogHeader>

          <TabsContent
            value="yedynka"
            class="@container flex min-h-0 grid-rows-[minmax(0,1fr)] flex-col gap-4"
            vibe="notebook"
          >
            <CardHeader>
              <CardCaption>PHP Backend Developer</CardCaption>
              <CardTitle>Wordpress, Yii2 and legacy PHP codebase from '98.</CardTitle>
            </CardHeader>
            <CardContent class="grid min-h-0 auto-cols-fr grid-flow-col @max-6xl:grid-flow-row">
              <Prose class="px-3">
                <p>
                  2016, the end of the second year of the university and I landed my first <i>real</i> programming job.
                </p>
                <p>
                  This was the place where it <b>"clicked"</b> for me and I unlocked the problem-solving part of my
                  brain I never before thought existed.
                </p>

                <p>
                  Back at 2016 the company was oriented on the internal market so I've got an opportunity to work on a
                  bunch of interesting projects involving a few well-known brands in Ukraine (and outside!) right from
                  the start!
                </p>
              </Prose>

              {/*<div class="bg-white shadow-sm">*/}

              <Tabs orientation="vertical" size="sm" class="min-h-0">
                <TabsList>
                  <TabsTrigger value={0} />
                  <TabsTrigger value={1} />
                </TabsList>

                <TabsContent value={0} class={cn('gap-2 p-4')}>
                  <CardHeader class="p-0">
                    <div class="flex w-full items-center justify-between">
                      <CardTitle class="text-2xl text-ph-warm-red">Ukranïer</CardTitle>
                      <Motion.a
                        href="https://www.ukrainer.net/en/"
                        class="flex gap-2 text-xl text-ph-cornflower-blue underline-offset-4 hover:underline"
                      >
                        ukrainer.net
                        <ExternalLinkIcon class="size-5" />
                      </Motion.a>
                    </div>
                  </CardHeader>
                  <Separator variant="thick" class="my-2 px-2" />
                  <CardContent class="grid min-h-0 grid-flow-col">
                    <Prose class="">
                      <h3>Context</h3>
                      <p>
                        It started at 2016 as an encyclopedic blog about one team's expedition into the deep – and
                        generally unknown – parts of Ukraine.
                      </p>

                      <p>
                        <span>Today, 10 years after, they grew to </span>
                        <q>
                          <i>
                            a community and organization that has been researching Ukraine and the Ukrainian context
                            since 2016, telling stories to Ukrainian audiences and broadcasting them to the world in
                            dozens of languages.
                          </i>
                        </q>
                      </p>
                      <p>
                        <span>Today, 10 years after, they grew to </span>
                        <q>
                          <i>
                            a community and organization that has been researching Ukraine and the Ukrainian context
                            since 2016, telling stories to Ukrainian audiences and broadcasting them to the world in
                            dozens of languages.
                          </i>
                        </q>
                      </p>
                    </Prose>
                  </CardContent>
                </TabsContent>
                <TabsContent value={1}></TabsContent>
              </Tabs>
            </CardContent>
          </TabsContent>

          <TabsContent value="pa" vibe="notebook">
            <p>Stuff about PettersonApps</p>
          </TabsContent>
        </Tabs>
      </InteractiveNode.Dialog>
    </InteractiveNode.Root>
  )
}

function Period(props: { from: string | number; to?: string | number; class?: string }) {
  return (
    <div
      class={cn(
        'absolute flex translate-x-(--scene-tx) game-transform items-center gap-1 text-2xl font-bold tracking-wider text-black select-none',
        props.class,
      )}
    >
      <span>{props.from}</span>
      {/*<ArrowRightIcon class="relative -top-0.5 stroke-3 size-5" />*/}
      {props.to && <span>{props.to}</span>}
    </div>
  )
}

function sceneX(x: number) {
  return `calc(var(--scene-tx) * -${SCALE} + ${(SCALE - 1) * 50 - x * SCALE}%)`
}

function sceneY(y: number) {
  return `${(SCALE - 1) * 50 - y * SCALE}%`
}
