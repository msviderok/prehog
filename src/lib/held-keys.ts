type Held = { heldKeys: string[]; heldCodes: Record<string, string> }

/** What is held down, without the keys in `hidden`. Those are codes, like `KeyD`. */
export function withoutHeld<T extends Held>(state: T, hidden: ReadonlySet<string>): T {
  if (!hidden.size) return state
  const shown = (key: string) => !hidden.has(state.heldCodes[key] ?? '')
  return {
    ...state,
    heldKeys: state.heldKeys.filter(shown),
    heldCodes: Object.fromEntries(Object.entries(state.heldCodes).filter(([key]) => shown(key))),
  }
}
