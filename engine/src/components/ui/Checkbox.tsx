export function Checkbox(props: { checked: boolean; change: (checked: boolean) => void }) {
  return <input type="checkbox" checked={props.checked} onChange={(event) => props.change(event.currentTarget.checked)} />
}
