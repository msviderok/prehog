export function StatusBar(props: { text: string }) {
  return (
    <div class="hb-status" classList={{ 'hb-on': Boolean(props.text) }} aria-hidden="true">
      {props.text}
    </div>
  )
}
