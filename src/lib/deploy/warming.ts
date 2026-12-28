// Si el proceso todavía está preparando su caché (src/lib/site/warm-up.ts). Aparte y sin
// dependencias: lo lee /api/health, que no puede cargar Payload ni la base.

// En globalThis: Next carga el arranque (src/instrumentation.ts) y las rutas por separado.
const store = globalThis as typeof globalThis & { __taWarmingUp?: boolean }

export function setWarmingUp(value: boolean): void {
  store.__taWarmingUp = value
}

export const isWarmingUp = (): boolean => store.__taWarmingUp === true
