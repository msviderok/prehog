import { cn } from 'cn'
import { splitProps, type ComponentProps } from 'solid-js'
import { Input as InputPrimitive } from '@msviderok/base-ui-solid/input'

function Input(props: ComponentProps<'input'>) {
  const [local, rest] = splitProps(props, ['class', 'type'])
  return (
    <InputPrimitive
      type={local.type}
      data-slot="input"
      class={cn(
        'h-9 w-full min-w-0 rounded-base border border-border bg-input/20 px-2.5 py-1 text-base text-foreground outline-hidden transition-[color,background-color,border-color,box-shadow] duration-150 ease-out file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/50 sm:text-sm',
        local.class,
      )}
      {...rest}
    />
  )
}

export { Input }
