// Las guías sin conexión en el navegador (PREM-14, S25). Lo arranca el botón de la cuenta
// (AccountButton), que solo existe con sesión, en su propio trozo: quien no tiene cuenta nunca
// baja este código. Con Premium sincroniza las copias con la lista de /api/guardadas; sin él borra
// lo que hubiera en el dispositivo. Al cargar la página la lista solo se pide si alguien la enseña
// (`wantSavedGuides`) o si a este dispositivo le falta algo: /api/me ya dice si alguna guía cambió y
// si la lista es otra. Vuelve a sincronizar al recuperar la red, al volver a
// la pestaña tras un rato y cuando alguien lo pide con OFFLINE_SYNC_EVENT (guardar, quitar,
// el interruptor).
import { apiFetch } from '@/lib/site/api-fetch'

import { clearCopies, pruneCopies, saveCopy, type CopyDeps } from './copies'
import {
  OFFLINE_CHANGED_EVENT,
  OFFLINE_SYNC_EVENT,
  browserStorage,
  hasOfflineState,
  readDevice,
  type OfflineDevice,
} from './device'
import {
  SHELL_PATH,
  forgetOffline,
  switchDevice,
  syncDevice,
  upToDate,
  type OfflinePlan,
  type SavedGuideRef,
  type SyncDeps,
} from './sync'

const WORKER_URL = '/sw.js'
/** Al volver a la pestaña, se sincroniza si la última vez fue hace más de esto. */
const IDLE_MS = 30 * 60_000

export type SavedGuide = SavedGuideRef & {
  zone: string | null
  level: number | null
  savedAt: string
  /** Avisos (PREM-13): cuándo Torre cambió el contenido, y si fue después de la última visita. */
  updatedAt?: string | null
  updated?: boolean
  /** La nota «Qué cambió», solo con `updated`. */
  changeNote?: string | null
}

/** Lo que reciben quienes escuchan OFFLINE_CHANGED_EVENT. */
export type OfflineSnapshot = {
  plan: OfflinePlan
  /** La lista de la cuenta, o `null` si aún no llegó. */
  saved: SavedGuide[] | null
  device: OfflineDevice
  /** La guía que se está bajando ahora. */
  downloading: number | null
  /** Si hay una sincronización en marcha (o pedida): el botón espera a ella antes de decir «Lista». */
  syncing: boolean
}

async function unregisterWorker(): Promise<void> {
  if (!('serviceWorker' in navigator)) return
  const registrations = await navigator.serviceWorker.getRegistrations()
  await Promise.all(
    registrations
      .filter((registration) =>
        [registration.active, registration.waiting, registration.installing].some((worker) =>
          worker?.scriptURL.endsWith(WORKER_URL),
        ),
      )
      .map((registration) => registration.unregister()),
  )
}

export function browserDeps(): SyncDeps {
  const copies: CopyDeps = {
    fetch: (url, init) => fetch(url, init),
    caches: window.caches,
    origin: window.location.origin,
  }
  const hasCaches = 'caches' in window
  return {
    storage: browserStorage(),
    now: Date.now,
    online: () => navigator.onLine,
    register: async () => {
      if (!('serviceWorker' in navigator)) return
      await navigator.serviceWorker.register(WORKER_URL, { scope: '/', updateViaCache: 'none' })
    },
    unregister: unregisterWorker,
    save: (path) => saveCopy(path, copies, { strip: path !== SHELL_PATH }),
    prune: (keep) => (hasCaches ? pruneCopies(keep, copies) : Promise.resolve()),
    clear: () => (hasCaches ? clearCopies(copies) : Promise.resolve()),
  }
}

/** Si el navegador puede guardar copias: service worker y Cache Storage (contexto seguro). */
export function offlineSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'caches' in window
}

let snapshot: OfflineSnapshot | null = null

/** El último estado conocido, para pintar al montar sin esperar al siguiente evento. */
export function offlineSnapshot(): OfflineSnapshot | null {
  return snapshot
}

function publish(next: OfflineSnapshot): void {
  snapshot = next
  window.dispatchEvent(new CustomEvent(OFFLINE_CHANGED_EVENT, { detail: next }))
}

const planOf = (value: unknown): OfflinePlan =>
  value === 'premium' ? 'premium' : value === 'lapsed' ? 'lapsed' : 'free'

/** Un solo navegador sincroniza a la vez aunque haya varias pestañas abiertas. */
function exclusive(run: () => Promise<void>): Promise<void> {
  const locks = (navigator as Navigator & { locks?: LockManager }).locks
  return locks ? locks.request('ta-web:offline-sync', () => run()).then(() => {}) : run()
}

let plan: OfflinePlan = 'free'
/** Si la página abierta enseña la lista. */
let wanted = false
let running = false
let again = false
let lastRun = 0

async function run(): Promise<void> {
  if (running) {
    again = true
    return
  }
  running = true
  lastRun = Date.now()
  const deps = browserDeps()
  const current = (): Omit<OfflineSnapshot, 'syncing'> => ({
    plan,
    saved: snapshot?.saved ?? null,
    device: readDevice(deps.storage),
    downloading: null,
  })
  // Antes del primer await: quien pidió la sincronización ya ve que está en marcha.
  publish({ ...current(), syncing: plan === 'premium' })
  try {
    if (plan !== 'premium') {
      // Sin Premium no se pide la lista: solo se borra lo que hubiera.
      const leftovers = hasOfflineState(deps.storage) || !!navigator.serviceWorker?.controller
      if (leftovers) await forgetOffline(deps)
      return
    }
    const { ok, data } = await apiFetch<{ plan?: unknown; key?: string; guides?: SavedGuide[] }>(
      '/api/guardadas',
    )
    // Sin una respuesta entera no se sabe qué tiene guardado: no se toca nada.
    if (!ok || !data) return
    plan = planOf(data.plan)
    const saved = Array.isArray(data.guides) ? data.guides : []
    publish({ ...current(), saved, syncing: true })
    if (!offlineSupported()) return
    await exclusive(async () => {
      await syncDevice(
        plan,
        saved,
        deps,
        (device, downloading) =>
          publish({ plan, saved, device: structuredClone(device), downloading, syncing: true }),
        data.key,
      )
    })
  } catch {
    // Sin red o sin espacio: la próxima vez.
  } finally {
    running = false
    publish({ ...current(), syncing: again })
    if (again) {
      again = false
      void run()
    }
  }
}

let listening = false

/** Si no hace falta pedir la lista: con Premium, y a este dispositivo no le falta ninguna copia. */
const upToDateWith = (key: string | undefined): boolean =>
  plan === 'premium' && key !== undefined && (!offlineSupported() || upToDate(key, browserDeps()))

/** La página abierta enseña la lista de guardadas: se pide, si aún no llegó. */
export function wantSavedGuides(): void {
  wanted = true
  if (listening && !running && plan === 'premium' && !snapshot?.saved) void run()
}

/** Arranca (o actualiza con un plan nuevo) las guías sin conexión del miembro de la sesión. */
export function startOffline(member: { plan?: unknown; saved?: { key: string } }): void {
  plan = planOf(member.plan)
  lastRun = Date.now()
  if (wanted || !upToDateWith(member.saved?.key)) void run()
  if (listening) return
  listening = true
  window.addEventListener('online', () => void run())
  window.addEventListener(OFFLINE_SYNC_EVENT, () => void run())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastRun > IDLE_MS) void run()
  })
}

/** El interruptor «Sin conexión en este dispositivo». */
export async function switchOffline(on: boolean): Promise<void> {
  const deps = browserDeps()
  const device = await switchDevice(on, deps)
  publish({ plan, saved: snapshot?.saved ?? null, device, downloading: null, syncing: on })
  if (on) void run()
}

/** Al salir de la cuenta (o si la página ve que ya no hay sesión): no queda nada en el dispositivo. */
export async function forgetThisDevice(): Promise<void> {
  try {
    await forgetOffline(browserDeps())
  } catch {
    // Con el almacenamiento bloqueado no hay nada que borrar, o no se puede: nunca lanza.
  }
}
