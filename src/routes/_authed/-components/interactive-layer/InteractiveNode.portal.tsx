import { type ParentProps } from 'solid-js'
import { Portal } from 'solid-js/web'

export function Root<T extends HTMLElement>(props: ParentProps<{ into: T | undefined }>) {
  let ref!: HTMLDivElement
  return (
    <div ref={ref}>
      <Portal mount={props.into ?? ref}>{props.children}</Portal>
    </div>
  )
}
