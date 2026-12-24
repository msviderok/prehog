import { For, Show, type JSX, type ParentProps } from 'solid-js'

/** A screen with one thing to say: a picture, a line, and what to do about it. */
export function Note(props: ParentProps<{ picture: JSX.Element; title: string; text?: string; status?: boolean }>) {
  return (
    <div class="empty-note" role={props.status ? 'status' : undefined}>
      <div class="big">{props.picture}</div>
      <h2>{props.title}</h2>
      <Show when={props.text}>
        <p>{props.text}</p>
      </Show>
      <Show when={props.children}>
        <div class="answers">{props.children}</div>
      </Show>
    </div>
  )
}

export function TitleBar(props: { title: string }) {
  return (
    <div class="talk-bar">
      <div class="who">
        <h2>{props.title}</h2>
      </div>
    </div>
  )
}

/** Looks like a QR code. Only a hedgehog can read it. */
export function QrCode(props: { seed: number }) {
  const path = () => qrPath(props.seed)
  return (
    <svg viewBox="0 0 21 21" shape-rendering="crispEdges" aria-hidden="true">
      <path fill-rule="evenodd" d={path()} />
    </svg>
  )
}

const FINDER = (x: number, y: number) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`

export function qrPath(seed: number) {
  let n = seed * 7919 + 13
  let path = FINDER(0, 0) + FINDER(14, 0) + FINDER(0, 14)
  for (let y = 0; y < 21; y++)
    for (let x = 0; x < 21; x++) {
      n = (n * 1103515245 + 12345) % 2147483648
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue
      if (n / 2147483648 > 0.52) path += `M${x} ${y}h1v1h-1z`
    }
  return path
}

/** The years on a sign, one below the other. */
export const Years = (props: { years: string[] }) => (
  <b>
    <For each={props.years}>
      {(year, index) => (
        <>
          <Show when={index() > 0}>
            <br />
          </Show>
          {year}
        </>
      )}
    </For>
  </b>
)

export const codeSeed = (stage: string) => Number(stage.at(-1))

/** The four corners around a code. */
export const Aim = (props: { style?: JSX.CSSProperties; class?: string }) => (
  <svg class={props.class ?? 'aim'} style={props.style} viewBox="0 0 84 84" aria-hidden="true">
    <path d="M4 24V10Q4 4 10 4H24M60 4H74Q80 4 80 10V24M80 60V74Q80 80 74 80H60M24 80H10Q4 80 4 74V60" />
  </svg>
)
