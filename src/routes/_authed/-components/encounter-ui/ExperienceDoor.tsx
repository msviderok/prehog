import { KeycapButton } from '@/components/game-ui/KeycapButton'
import { guest } from '@/lib/guest'
import { Show } from 'solid-js'
import { useGlobalState } from '../GlobalStateContext'
import { EncounterUiContext, InteractiveNodeContext } from '../interactive-layer/context'
import { useSceneContext } from '../Scene.context'
import { useChoiceAction, type Choice } from './Choice'
import { OutlineLines } from './Limelight'
import './experience-door.css'

const enterTour = { key: 'E', label: "See where I've worked", goTo: 'tour' } satisfies Choice

/** The edge of `.doorway`, and everything outside of it. */
const DOOR = 'M215 572V295Q216 257 243 243H357Q384 257 385 295V572Z'
const OUTSIDE = `M0 0H900V575H0Z${DOOR}`

function Bulb(props: { x: number; y: number; index: number }) {
  return (
    <>
      <circle class="bulb" cx={props.x} cy={props.y} r="8.5" style={{ '--i': props.index }} />
      <circle cx={props.x - 3} cy={props.y - 3} r="2.4" fill="white" />
    </>
  )
}

function Key() {
  return (
    <span class="key">
      <span class="desktop-key">E</span>
      <span class="touch-key">Tap</span>
    </span>
  )
}

function DoorControl() {
  const action = useChoiceAction()
  return (
    <KeycapButton.Keycap
      class="hit"
      type="button"
      hotkey={enterTour.key}
      label=""
      aria-label={guest.playing() ? 'Sign in to see where I’ve worked' : enterTour.label}
      disabled={action.disabled()}
      onPress={(event) => action.press(enterTour, event)}
    >
      <span class="valance" aria-hidden="true">
        <Key />
        <span class="lettering">{guest.playing() ? 'to sign in and step inside' : 'to see where I’ve worked'}</span>
      </span>
      <span class="tip" aria-hidden="true">
        <Key />
      </span>
    </KeycapButton.Keycap>
  )
}

export function ExperienceDoor(props: { active: boolean }) {
  const sceneName = useSceneContext()
  const { gameState } = useGlobalState()
  const nodes = gameState.scene(sceneName).nodes
  const encounter = () => {
    const point = gameState.encounters(sceneName).find(({ encounter }) => encounter === 'experience')
    const node = point && nodes.get(point.id)
    return point && node ? { id: point.id, node } : undefined
  }

  return (
    <div class="experience-door" data-surface="scenery" classList={{ lit: props.active, locked: guest.playing() }}>
      <div class="door-art" aria-hidden="true">
        <div class="door-in-the-light" />
        <div class="doorway">
          <svg width="174" height="329" viewBox="0 0 174 329">
            <rect width="174" height="329" fill="var(--door-light-edge)" />
            <path d="M58 0H174V329H20Z" fill="var(--door-light-mid)" />
            <path d="M88 0H152L174 150V329H70Z" fill="var(--door-light-center)" />
          </svg>
          <div class="leaf">
            <svg width="174" height="329" viewBox="0 0 174 329" stroke="var(--ink)" stroke-width="5">
              <path d="M2 329V52Q3 14 30 0H144Q171 14 172 52V329Z" fill="var(--leaf-fill)" />
              <path d="M4 84V52Q5 16 31 2H143Q169 16 170 52V84Z" fill="var(--leaf-shade)" stroke="none" />
              <path d="M2 329V52Q3 14 30 0H144Q171 14 172 52V329Z" fill="none" />
              <rect x="127" y="194" width="36" height="9" fill="var(--handle)" stroke-width="4" />
            </svg>
            <div class="cord"></div>
            <div class="open"></div>
          </div>
        </div>
        <svg class="door-outline" width="900" height="580" viewBox="0 0 900 580">
          <clipPath id="outside-the-door">
            <path clip-rule="evenodd" d={OUTSIDE} />
          </clipPath>
          <g clip-path="url(#outside-the-door)">
            <OutlineLines d={DOOR} scale={1.475} on={props.active} />
          </g>
        </svg>
        <svg class="spill" width="1350" height="732" viewBox="0 0 1350 732">
          <path d="M216 574H385L452 732H176Z" fill="var(--spill-fill)" />
        </svg>

        <svg class="sign" width="1350" height="732" viewBox="0 0 1350 732">
          {/* Posts stand on the awning’s front lip. */}
          <g stroke="var(--ink)" stroke-width="4.5" fill="var(--post)">
            <path d="M402 160H420V212H402Z M686 160H704V212H686Z" />
            <path d="M388 208H434V222H388Z M672 208H718V222H672Z" />
          </g>
          <path
            d="M346 72L768 66L762 184L350 180Z"
            transform="translate(5 8)"
            fill="var(--ink)"
            stroke="var(--ink)"
            stroke-width="5"
          />
          <path class="face" d="M346 72L768 66L762 184L350 180Z" stroke="var(--ink)" stroke-width="5" />
          <text
            x="557"
            y="150"
            text-anchor="middle"
            font-size="70"
            font-weight="800"
            fill="var(--paper)"
            textLength="378"
            lengthAdjust="spacingAndGlyphs"
          >
            Experience
          </text>
          <g fill="none">
            <path d="M305 57H742" stroke="var(--ink)" stroke-width="46" />
            <path d="M300 49H740" stroke="var(--ink)" stroke-width="46" />
            <path class="gold" d="M300 49H740" stroke-width="36" />
          </g>
          {Array.from({ length: 8 }, (_, i) => (
            <Bulb x={728 - i * 53} y={49} index={i} />
          ))}
          <g class="arm">
            <path d="M280 49V188H242L304 276L364 188H322V49Z" fill="var(--ink)" stroke="var(--ink)" stroke-width="5" />
            <path
              class="goldf"
              d="M279 49V180H238L300 268L362 180H321V49Q320 28 300 28Q280 28 279 49Z"
              stroke="var(--ink)"
              stroke-width="5"
            />
            <path d="M283 52V66Q300 72 317 66V52Z" class="goldf" stroke="none" />
            {[49, 97, 145, 193].map((y, i) => (
              <g classList={{ 'last-bulb': i === 3 }}>
                <Bulb x={300} y={y} index={8 + i} />
              </g>
            ))}
          </g>
        </svg>
      </div>
      <div class="door-controls">
        <Show when={encounter()} keyed>
          {(entry) => (
            <InteractiveNodeContext.Provider value={entry}>
              <EncounterUiContext.Provider value={{ active: () => props.active, reduced: () => false }}>
                <DoorControl />
              </EncounterUiContext.Provider>
            </InteractiveNodeContext.Provider>
          )}
        </Show>
      </div>
    </div>
  )
}
