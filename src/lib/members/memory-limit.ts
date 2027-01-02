// Contadores de peticiones en la memoria del proceso, para las lecturas: contarlas en la base
// cuesta una escritura por lectura. Se pierden al reiniciar y solo valen con una copia de la web,
// la que hay (.railway/railway.ts). Lo que protege una cuenta o un correo (entrar, registrarse,
// códigos) y lo que escribe se sigue contando en la base (takeLimit, ./rate-limit.ts).
import type { RateLimit } from './rate-limit'

type Counter = { count: number; windowEnd: number }
type Shared = { counters: Map<string, Counter>; nextSweep: number }

/** Cada cuánto se tiran los contadores vencidos, para que no se quede uno por miembro. */
const SWEEP_MS = 60_000

// En globalThis: Next empaqueta las rutas por separado y todas cuentan en el mismo sitio.
const KEY = Symbol.for('ta-web.memory-limits')
const store = globalThis as typeof globalThis & { [KEY]?: Shared }

const shared = (): Shared => (store[KEY] ??= { counters: new Map(), nextSweep: 0 })

/** Cuenta un uso de `key` en su ventana fija; `false` si se pasó. */
export function takeInMemory(key: string, { max, windowMs }: RateLimit, now: number): boolean {
  const state = shared()
  if (now >= state.nextSweep) {
    for (const [name, { windowEnd }] of state.counters) {
      if (windowEnd <= now) state.counters.delete(name)
    }
    state.nextSweep = now + SWEEP_MS
  }
  const current = state.counters.get(key)
  if (!current || current.windowEnd <= now) {
    state.counters.set(key, { count: 1, windowEnd: now + windowMs })
    return max >= 1
  }
  current.count += 1
  return current.count <= max
}

/** Cuántos contadores hay guardados, para las pruebas. */
export const memoryLimitCount = (): number => shared().counters.size

/** Como recién arrancado, para las pruebas. */
export function clearMemoryLimits(): void {
  delete store[KEY]
}
