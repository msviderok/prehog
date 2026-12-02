import { Prose } from '@/components/Prose'
import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { CardCaption, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DialogClose, DialogHeader } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { ExternalLinkIcon } from 'lucide-solid'
import { For, Show, type JSX } from 'solid-js'
import { Motion } from 'solid-motionone'

export function StageDialog(props: {
  onClose?: () => void
  items: Array<{
    value: string
    trigger: JSX.Element
    role?: JSX.Element
    title?: JSX.Element
    description: JSX.Element
    projects?: Array<{
      title: JSX.Element
      link: { href: string; children: JSX.Element }
      content: JSX.Element
    } | null>
  }>
}) {
  const { interaction } = useGlobalState()
  return (
    <InteractiveNode.Dialog>
      <Tabs>
        <DialogHeader>
          <TabsList>
            <For each={props.items}>{(i) => <TabsTrigger value={i.value}>{i.trigger}</TabsTrigger>}</For>
          </TabsList>

          <DialogClose
            render={(p) => (
              <KeycapButton.Keycap
                size="default"
                hotkey="Escape"
                onPress={() => {
                  props.onClose?.()
                  interaction.finish()
                }}
                {...p}
              />
            )}
          />
        </DialogHeader>

        <For each={props.items}>
          {(i) => (
            <TabsContent
              value={i.value}
              variant="scenery"
              surface="notebook"
              class="@container flex min-h-0 grid-rows-[minmax(0,1fr)] flex-col"
            >
              <Show when={i.projects} fallback={i.description}>
                <CardHeader>
                  <CardCaption>{i.role}</CardCaption>
                  <CardTitle>{i.title}</CardTitle>
                </CardHeader>
                <CardContent class="grid min-h-0 auto-cols-fr grid-flow-col @max-6xl:grid-flow-row">
                  <Prose class="px-3">{i.description}</Prose>

                  <Tabs orientation="vertical" size="sm" class="min-h-0">
                    <TabsList>
                      <For each={i.projects}>{(_, idx) => <TabsTrigger value={idx()} />}</For>
                    </TabsList>

                    <For each={i.projects}>
                      {(p, idx) => (
                        <TabsContent
                          value={idx()}
                          variant="scenery"
                          surface="paper"
                          class={p ? 'gap-2 p-4' : undefined}
                        >
                          <Show when={p} keyed>
                            {(project) => (
                              <>
                                <CardHeader class="p-0">
                                  <div class="flex w-full items-center justify-between">
                                    <CardTitle class="text-2xl text-ph-warm-red">{project.title}</CardTitle>
                                    <Motion.a
                                      href={project.link.href}
                                      class="flex gap-2 text-xl text-ph-cornflower-blue underline-offset-4 hover:underline"
                                    >
                                      {project.link.children}
                                      <ExternalLinkIcon class="size-5" />
                                    </Motion.a>
                                  </div>
                                </CardHeader>
                                <Separator variant="thick" class="my-2 px-2" />
                                <CardContent class="grid min-h-0 grid-flow-col">
                                  <Prose class="">{project.content}</Prose>
                                </CardContent>
                              </>
                            )}
                          </Show>
                        </TabsContent>
                      )}
                    </For>
                  </Tabs>
                </CardContent>
              </Show>
            </TabsContent>
          )}
        </For>
      </Tabs>
    </InteractiveNode.Dialog>
  )
}
