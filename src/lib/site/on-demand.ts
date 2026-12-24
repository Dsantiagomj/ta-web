// Un trozo que casi nadie usa en una visita: baja al acercarse a su botón (el ratón, el foco o el
// dedo) y, si no dio tiempo, al pulsarlo. Con sesión hay varios, y juntos pesaban en cada página.

export interface OnDemand<T> {
  /** Lo que trae el trozo, o `undefined` si aún no llegó. */
  readonly now: T | undefined
  /** Lo pide una sola vez, y otra si falló. */
  load(): Promise<T>
  /** Lo pide sin esperarlo ni avisar si falla: el botón lo dirá al pulsarlo. */
  prepare(): void
}

export function onDemand<T>(get: () => Promise<T>): OnDemand<T> {
  let now: T | undefined
  let asked: Promise<T> | undefined
  const load = () =>
    (asked ??= get().then(
      (value) => (now = value),
      (error: unknown) => {
        asked = undefined
        throw error
      },
    ))
  return {
    get now() {
      return now
    },
    load,
    prepare: () => void load().catch(() => {}),
  }
}
