import { KeycapButton } from '@/components/game-ui/KeycapButton'
import type { Hotkey } from '@tanstack/solid-hotkeys'
import type { JSX } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { isNearest } from '../interactive-layer/InteractiveNode.marker'
import { useSceneChange } from '../interactive-layer/useSceneChange'
import { useSceneContext } from '../Scene.context'
import { useEncounterUi, useInteractiveNode } from '../interactive-layer/context'

export type Choice = {
  key: Hotkey
  label: JSX.Element
  goTo?: CurrentScene
  dramatic?: boolean
  onInteract?: (node: InteractiveNode) => void
  hidden?: boolean
  preferNearest?: boolean
}

export function useChoiceAction() {
  const { node, id } = useInteractiveNode()
  const { player, interaction, gameState } = useGlobalState()
  const sceneName = useSceneContext()
  const changeScene = useSceneChange()
  const { active } = useEncounterUi()
  const disabled = () => !active() || interaction.isActive() || player.isLocked() || !node.collided()

  return {
    disabled,
    press(choice: Choice, event: KeyboardEvent | MouseEvent) {
      if (disabled()) return
      if (choice.preferNearest && event instanceof KeyboardEvent && node.type === 'popover') {
        if (!isNearest(node, player.x, gameState.scene(sceneName))) return
      }
      if (choice.goTo)
        void changeScene({ nodeId: id, fromScene: sceneName, goTo: choice.goTo, dramatic: choice.dramatic })
      else choice.onInteract?.(node)
    },
  }
}

export function ChoiceRow(props: { choice: Choice; index?: number; enabled?: boolean; hint?: boolean }) {
  const action = useChoiceAction()
  return (
    <KeycapButton.Keycap
      class={props.hint ? 'hint' : props.choice.key === 'Escape' ? 'choice mute' : 'choice'}
      type="button"
      hidden={props.choice.hidden}
      hotkey={props.choice.key}
      label={props.choice.key === 'Escape' ? 'Esc' : undefined}
      disabled={props.enabled === false || action.disabled()}
      onPress={(event) => action.press(props.choice, event)}
      style={{ '--d': `${(props.index ?? 0) * 70}ms` }}
    >
      {!props.hint && (
        <span class="arrow" aria-hidden="true">
          ▸
        </span>
      )}
      <span class="lbl">{props.choice.label}</span>
    </KeycapButton.Keycap>
  )
}
