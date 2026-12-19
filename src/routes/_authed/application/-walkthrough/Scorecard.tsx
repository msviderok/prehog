import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { DialogClose, DialogTitle } from '@/components/ui/dialog'
import { useGlobalState } from '@/routes/_authed/-components/GlobalStateContext'
import { useSceneChange } from '@/routes/_authed/-components/interactive-layer'
import { For, Show } from 'solid-js'
import { Portrait } from './WalkthroughHud'
import { SCRIPT, scoreEvidenceSegments } from './walkthroughState'

function ScorecardLink(props: { label: string; href: string }) {
  return (
    <Show
      when={!props.href.startsWith('TODO(you)')}
      fallback={
        <button class="aw-keycap" type="button" disabled title={props.href}>
          {props.label}
        </button>
      }
    >
      <a class="aw-keycap" href={props.href} target="_blank" rel="noopener noreferrer">
        {props.label}
      </a>
    </Show>
  )
}

export function Scorecard() {
  const { gameState, interaction, player } = useGlobalState()
  const sceneChange = useSceneChange()
  const { contact, evidence, next } = SCRIPT.outro.cta

  async function nextScene() {
    interaction.finish()
    const target = gameState.encounter('door')
    if (!target) return
    const canceled = !(await player.autoWalkTo2D(target))
    if (gameState.currentScene() !== 'application' || interaction.isActive() || canceled) return
    await sceneChange({ nodeId: target.id, goTo: next.goTo, fromScene: 'application' })
  }

  return (
    <div class="aw-sheet" data-surface="paper">
      <header>
        <div>
          <DialogTitle>My scorecard</DialogTitle>
          <p>Every section of the PostHog Product Engineer posting, rated honestly.</p>
        </div>
        <DialogClose
          render={(closeProps) => (
            <KeycapButton.Keycap size="default" hotkey="Escape" onPress={() => interaction.finish()} {...closeProps} />
          )}
        />
      </header>
      <div class="aw-scroll">
        <For each={SCRIPT.stops}>
          {(stop) => (
            <div class="aw-row">
              <Portrait stop={stop} />
              <div>
                <b>{stop.sectionTitle}</b>
                <span>
                  <For each={scoreEvidenceSegments(stop.fit.evidence)}>
                    {(segment) => (segment.todo ? <span class="aw-todo">{segment.text}</span> : segment.text)}
                  </For>
                </span>
              </div>
              <span class="aw-fit" data-fit={stop.fit.label}>
                {stop.fit.label}
              </span>
            </div>
          )}
        </For>
      </div>
      <footer>
        <ScorecardLink {...contact} />
        <ScorecardLink {...evidence} />
        <span class="aw-spacer" />
        <button class="aw-keycap aw-mustard" type="button" onClick={() => void nextScene()}>
          {next.label} ▸
        </button>
      </footer>
    </div>
  )
}
