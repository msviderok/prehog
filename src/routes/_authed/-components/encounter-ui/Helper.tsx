import { For, Index, Show, createEffect, createSignal, onCleanup, type JSX } from 'solid-js'
import placardImage from '../../main/-assets/helper_placard.png?url'
import teacherImage from '../../main/-assets/helper_teacher.jpg?url'
import painterImage from '../../main/-assets/helper_painter.png?url'
import { ChoiceRow, useChoiceAction, type Choice } from './Choice'
import { registerEncounterSlot, useEncounterUi } from '../interactive-layer/context'
import { encounterPrefs } from './encounterPrefs'
import { HintView } from './Hint'

const PICT = {
  hanger:
    '<path d="M50 30 V24 Q50 14 58 14 Q66 14 66 22" /><path d="M50 30 L14 54 H86 Z" /><path d="M28 58 L24 90 H76 L72 58" />',
  spray:
    '<rect x="34" y="34" width="32" height="56" rx="6" /><path d="M42 34 V24 H58 V34" /><path d="M66 22 Q78 18 84 10 M66 26 Q82 26 90 22 M66 30 Q80 34 88 36" />',
  door: '<rect x="26" y="14" width="40" height="76" rx="4" /><circle cx="56" cy="54" r="3" /><path d="M72 52 H94 M86 44 L94 52 L86 60" />',
}

type HelperProps = {
  kind: 'placard' | 'teacher' | 'painter'
  title?: string
  head: string
  line: JSX.Element
  placard: readonly string[]
  chalk: readonly string[]
  pict: keyof typeof PICT
  choices: readonly Choice[]
}

export function Helper(props: HelperProps) {
  return registerEncounterSlot('helper', () => (
    <Show
      when={!encounterPrefs.tipsOff()}
      fallback={
        <>
          <HintView
            choice={props.choices.find((choice) => !choice.hidden && choice.key !== 'Escape' && choice.key !== 'Q')}
          />
          <For each={props.choices.filter((choice) => choice.hidden)}>{(choice) => <ChoiceRow choice={choice} />}</For>
        </>
      }
    >
      <HelperView {...props} />
    </Show>
  ))
}

function HelperView(props: HelperProps) {
  const { active, reduced } = useEncounterUi()
  const action = useChoiceAction()
  const [visible, setVisible] = createSignal(false)
  createEffect(() => {
    setVisible(false)
    if (!active()) return
    if (reduced()) setVisible(true)
    else {
      const timer = setTimeout(() => setVisible(true), props.kind === 'teacher' ? 1050 : 1350)
      onCleanup(() => clearTimeout(timer))
    }
  })

  const choices = () => (
    <For each={props.choices}>
      {(choice, index) => (
        <ChoiceRow
          choice={choice}
          index={index()}
          enabled={(choice.key !== 'Q' && choice.key !== 'Escape') || visible()}
        />
      )}
    </For>
  )
  const close = () => (
    <button
      type="button"
      class="x"
      aria-label="Close"
      disabled={!visible() || action.disabled()}
      onClick={(event) => {
        const escape = props.choices.find((choice) => choice.key === 'Escape')
        if (escape) action.press(escape, event)
      }}
    >
      ✕
    </button>
  )

  return (
    <div class="helper" classList={{ ready: active() }}>
      <Show when={props.kind !== 'teacher'}>
        <div class="balloon">
          {close()}
          <h3>
            <span class="i">i</span>
            {props.head}
          </h3>
          <p class="hl">{props.line}</p>
          <div class="choices">{choices()}</div>
        </div>
      </Show>
      <Show when={props.kind === 'placard'}>
        <div class="who placard">
          <Crop src={placardImage} alt="Helper hog holding a sign" source={[1080, 1080]} crop={[290, 220, 560, 640]} />
          <div class="sign-text">
            <Index each={props.placard}>{(line) => <span>{line()}</span>}</Index>
          </div>
        </div>
      </Show>
      <Show when={props.kind === 'painter'}>
        <div class="who painter">
          <Crop src={painterImage} alt="Painter hog at an easel" source={[1080, 1080]} crop={[130, 340, 780, 600]} />
          <svg class="canvas" viewBox="0 0 390 300" aria-hidden="true">
            <polygon class="wipe" points="30,52 124,31 146,170 54,187" fill="white" stroke="none" />
            <g
              class="pict"
              transform="matrix(.98 -.21 .24 1.38 30 52)"
              fill="none"
              stroke="var(--coral)"
              stroke-width="5"
              stroke-linecap="round"
              stroke-linejoin="round"
              innerHTML={PICT[props.pict].replace(
                /<(path|rect|circle)/g,
                (match, _tag, offset) => `${match} pathLength="1" style="--s:${offset % 7}"`,
              )}
            />
          </svg>
        </div>
      </Show>
      <Show when={props.kind === 'teacher'}>
        <div class="who teacher" role="dialog" aria-label="Hog Help">
          <div class="titlebar">
            <span>🦔</span>
            <span class="t">Hog Help: {props.title}</span>
            {close()}
          </div>
          <div class="shot">
            <Crop
              src={teacherImage}
              alt="Teacher hog at a chalkboard"
              source={[1920, 1080]}
              crop={[470, 30, 1300, 770]}
            />
            <div class="chalk">
              <For each={props.chalk}>
                {(line, i) => (
                  <div class="ln" classList={{ small: i() > 0 }} style={{ '--l': i() }}>
                    {line}
                  </div>
                )}
              </For>
            </div>
          </div>
          <div class="buttons">{choices()}</div>
        </div>
      </Show>
    </div>
  )
}

function Crop(props: { src: string; alt: string; source: [number, number]; crop: [number, number, number, number] }) {
  const [x, y, width, height] = props.crop
  const [sourceWidth, sourceHeight] = props.source
  return (
    <div class="helper-crop" style={{ 'aspect-ratio': `${width}/${height}` }}>
      <img
        src={props.src}
        alt={props.alt}
        style={{
          width: `${(sourceWidth / width) * 100}%`,
          height: `${(sourceHeight / height) * 100}%`,
          left: `${(-x / width) * 100}%`,
          top: `${(-y / height) * 100}%`,
        }}
      />
    </div>
  )
}
