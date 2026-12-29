import { useSyncExternalStore } from 'react'

import { DEFAULT_PLAN, planOf, type AlmanaxPlan } from '@/lib/almanax/plan'
import { ALMANAX_PLAN_KEY } from '@/lib/browser-storage/keys'
import { jsonText, localStore, readText, writeText } from '@/lib/browser-storage/storage'

// La lista de ofrendas de este navegador (lib/almanax/plan.ts), la misma en la página y en la
// ventana de «Encima del juego». Se va al cerrar sesión, con lo demás (account-traces.ts).

const parse = jsonText(planOf)

/** Lo escogido que el navegador no dejó guardar: vale mientras la página esté abierta. */
let unsaved: string | null = null
let last: { text: string | null; plan: AlmanaxPlan } | null = null

/** La lista de ahora: el mismo objeto mientras no cambie lo guardado. */
function plan(): AlmanaxPlan {
  const text = unsaved ?? readText(localStore(), ALMANAX_PLAN_KEY) ?? null
  if (last?.text !== text || !last) last = { text, plan: parse(text) }
  return last.plan
}

const listeners = new Set<() => void>()
const tell = () => {
  for (const listener of listeners) listener()
}
function onStorage({ key }: StorageEvent) {
  // `null`: se borró todo.
  if (key !== null && key !== ALMANAX_PLAN_KEY) return
  unsaved = null
  tell()
}

export function setPlan(change: Partial<AlmanaxPlan>): void {
  const text = JSON.stringify({ ...plan(), ...change })
  unsaved = writeText(localStore(), ALMANAX_PLAN_KEY, text) === 'ok' ? null : text
  tell()
}

/** Avisa de cada cambio, también de los de otra pestaña. */
function onPlan(listener: () => void) {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

export const usePlan = () => useSyncExternalStore(onPlan, plan, () => DEFAULT_PLAN)
