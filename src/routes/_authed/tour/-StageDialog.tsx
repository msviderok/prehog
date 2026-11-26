import { Prose } from '@/components/Prose'
import { CardCaption, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DialogHeader } from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import * as InteractiveNode from '@/routes/_authed/-components/interactive-layer'
import { cn } from 'cn'
import { ExternalLinkIcon } from 'lucide-solid'
import { For, type JSX } from 'solid-js'
import { Motion } from 'solid-motionone'

export function StageDialog(props: {
  items: Array<{
    value: string
    trigger: JSX.Element
    role: JSX.Element
    title: JSX.Element
    description: JSX.Element
    projects: Array<{
      title: JSX.Element
      link: { href: string; children: JSX.Element }
      content: JSX.Element
    }>
  }>
}) {
  return (
    <InteractiveNode.Dialog>
      <Tabs>
        {/*<div ref={dialogContainerRef} class="size-100" />*/}

        <DialogHeader>
          <TabsList>
            <For each={props.items}>{(i) => <TabsTrigger value={i.value}>{i.trigger}</TabsTrigger>}</For>
          </TabsList>
        </DialogHeader>

        <For each={props.items}>
          {(i) => (
            <TabsContent
              value={i.value}
              vibe="notebook"
              class="@container flex min-h-0 grid-rows-[minmax(0,1fr)] flex-col gap-4"
            >
              <CardHeader>
                <CardCaption>{i.role}</CardCaption>
                <CardTitle>{i.title}</CardTitle>
              </CardHeader>
              <CardContent class="grid min-h-0 auto-cols-fr grid-flow-col @max-6xl:grid-flow-row">
                <Prose class="px-3">{i.description}</Prose>

                <Tabs orientation="vertical" size="sm" class="min-h-0">
                  <TabsList>
                    <For each={i.projects}>{(p, idx) => <TabsTrigger value={idx()} />}</For>
                  </TabsList>

                  <For each={i.projects}>
                    {(p, idx) => (
                      <TabsContent value={idx()} class="gap-2 p-4">
                        <CardHeader class="p-0">
                          <div class="flex w-full items-center justify-between">
                            <CardTitle class="text-2xl text-ph-warm-red">{p.title}</CardTitle>
                            <Motion.a
                              href={p.link.href}
                              class="flex gap-2 text-xl text-ph-cornflower-blue underline-offset-4 hover:underline"
                            >
                              {p.link.children}
                              <ExternalLinkIcon class="size-5" />
                            </Motion.a>
                          </div>
                        </CardHeader>
                        <Separator variant="thick" class="my-2 px-2" />
                        <CardContent class="grid min-h-0 grid-flow-col">
                          <Prose class="">{p.content}</Prose>
                        </CardContent>
                      </TabsContent>
                    )}
                  </For>
                </Tabs>
              </CardContent>
            </TabsContent>
          )}
        </For>
      </Tabs>
    </InteractiveNode.Dialog>
  )
}
