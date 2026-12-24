// La clasificación del mes y el reto de hoy de quien mira, una vez para toda la página. Quien no ha
// entrado lee la de todos, que guarda la CDN; un miembro, la suya (src/lib/games/http.ts).
import { useSyncExternalStore } from 'react'

import type { Ladder } from '@/lib/games/protocol'
import { apiFetch } from '@/lib/site/api-fetch'
import { MAY_HAVE_SESSION } from '@/lib/site/session-hint'

export type LadderState = {
  /** `loading` también al volver a pedirla: `ladder` es entonces la de antes. `off`: sin cuentas no hay. */
  at: 'loading' | 'ready' | 'failed' | 'off'
  ladder: Ladder | null
}

const FIRST: LadderState = { at: 'loading', ladder: null }
/** Al volver a la pestaña se pide otra vez si la que hay tiene más de esto. */
const OLD_MS = 60_000

let state = FIRST
let asked = 0
const listeners = new Set<() => void>()

function set(next: LadderState) {
  state = next
  listeners.forEach((listener) => listener())
}

/** La clasificación, o `null` si las cuentas están apagadas. */
async function ask(): Promise<Ladder | null> {
  const url = '/api/juegos/clasificacion'
  const signal = AbortSignal.timeout(15_000)
  let answer = MAY_HAVE_SESSION.test(document.cookie)
    ? await apiFetch<Ladder>(`${url}/miembro`, { signal })
    : null
  if (!answer || answer.status === 401) {
    answer = await apiFetch<Ladder>(url, { signal, cache: 'default' })
  }
  if (answer.status === 404) return null
  if (!answer.ok || !answer.data) throw new Error(`${url} respondió ${answer.status}`)
  return answer.data
}

/** Pide la clasificación: la primera vez, y cada vez que un reto la cambia. */
export async function loadLadder(): Promise<void> {
  const mine = (asked = Date.now() > asked ? Date.now() : asked + 1)
  set({ ...state, at: 'loading' })
  try {
    const ladder = await ask()
    if (mine === asked) set({ at: ladder ? 'ready' : 'off', ladder })
  } catch {
    if (mine === asked) set({ ...state, at: 'failed' })
  }
}

function back() {
  if (document.visibilityState === 'visible' && Date.now() - asked > OLD_MS) void loadLadder()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', back)
    window.addEventListener('pageshow', back)
    if (asked === 0) void Promise.resolve().then(loadLadder)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size > 0) return
    document.removeEventListener('visibilitychange', back)
    window.removeEventListener('pageshow', back)
  }
}

export const useLadder = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => FIRST,
  )
