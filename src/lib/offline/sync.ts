// La sincronización de las copias sin conexión (PREM-14, S25): deja en el dispositivo una copia
// de cada guía guardada de un miembro Premium y de /sin-conexion, renueva las que envejecen y
// borra lo que sobra. Sin Premium borra todo (copias, estado y service worker). Sin red no
// toca nada. Las dependencias del navegador llegan en `deps` (ver start.ts).
import {
  forgetDevice,
  hasOfflineState,
  readDevice,
  writeDevice,
  type OfflineDevice,
} from './device'
import type { StorageLike } from '@/lib/browser-storage/storage'

/** Cada cuánto se renueva una copia: así un cambio de Torre llega el mismo día. */
export const REFRESH_MS = 6 * 60 * 60_000
/** La página que sale sin red cuando la guía pedida no está guardada. */
export const SHELL_PATH = '/sin-conexion'

export type SavedGuideRef = { id: number; slug: string; title: string }
export type OfflinePlan = 'free' | 'premium' | 'lapsed'

export type SyncDeps = {
  storage: StorageLike
  now: () => number
  online: () => boolean
  register: () => Promise<void>
  unregister: () => Promise<void>
  /** Guarda la copia de una ruta y devuelve las URL de sus archivos (copies.ts). */
  save: (path: string) => Promise<string[]>
  prune: (keep: { pages: string[]; assets: string[] }) => Promise<void>
  clear: () => Promise<void>
}

/** Lo que pinta quien escucha: el estado y la guía que se está bajando (o `null`). */
export type SyncProgress = (device: OfflineDevice, downloading: number | null) => void

/** Borra todo lo de este dispositivo: copias, worker y estado. */
export async function forgetOffline(deps: SyncDeps): Promise<void> {
  await Promise.all([deps.clear(), deps.unregister()])
  forgetDevice(deps.storage)
}

const stale = (at: number, deps: SyncDeps) => deps.now() - at > REFRESH_MS

/**
 * Si este dispositivo ya tiene lo que debe con la lista `list` de la cuenta (`saved.key` de
 * /api/me): todas las copias, ninguna vieja. Con las copias apagadas no le falta nada.
 */
export function upToDate(list: string, deps: SyncDeps): boolean {
  const device = readDevice(deps.storage)
  if (!device.on) return true
  const copies = [device.shell, ...Object.values(device.guides)]
  return device.list === list && copies.every((copy) => copy && !stale(copy.at, deps))
}

/**
 * Si el dispositivo sigue queriendo copias: otra pestaña pudo apagar el interruptor o salir de
 * la cuenta mientras esta bajaba una. Entonces se para y se vuelve a borrar lo que bajó.
 */
async function stillWanted(deps: SyncDeps): Promise<boolean> {
  if (hasOfflineState(deps.storage) && readDevice(deps.storage).on) return true
  await Promise.all([deps.clear(), deps.unregister()])
  return false
}

export async function syncDevice(
  plan: OfflinePlan,
  guides: SavedGuideRef[],
  deps: SyncDeps,
  progress: SyncProgress = () => {},
  /** La clave de `guides`: con todo bajado se apunta (ver `upToDate`). */
  list?: string,
): Promise<OfflineDevice> {
  if (plan !== 'premium') {
    await forgetOffline(deps)
    return readDevice(deps.storage)
  }
  const device = readDevice(deps.storage)
  if (!device.on || !deps.online()) return device
  delete device.list

  await deps.register()
  // Desde aquí el dispositivo consta como encendido: si otra pestaña lo borra, stillWanted lo ve.
  writeDevice(deps.storage, device)
  if (!device.shell || stale(device.shell.at, deps)) {
    try {
      const assets = await deps.save(SHELL_PATH)
      if (!(await stillWanted(deps))) return readDevice(deps.storage)
      device.shell = { at: deps.now(), assets }
      writeDevice(deps.storage, device)
    } catch {
      // Sin la página de respaldo, las guías guardadas siguen abriendo.
    }
  }

  for (const guide of guides) {
    const id = String(guide.id)
    const copy = device.guides[id]
    if (copy && copy.slug === guide.slug && !stale(copy.at, deps)) continue
    progress(device, guide.id)
    try {
      const assets = await deps.save(`/${guide.slug}`)
      if (!(await stillWanted(deps))) return readDevice(deps.storage)
      device.guides[id] = { slug: guide.slug, title: guide.title, at: deps.now(), assets }
      writeDevice(deps.storage, device)
    } catch {
      // Se queda la copia anterior, si había; la próxima sincronización lo intenta otra vez.
    }
  }

  const wanted = new Set(guides.map((guide) => String(guide.id)))
  for (const id of Object.keys(device.guides)) if (!wanted.has(id)) delete device.guides[id]
  if (guides.every(({ id, slug }) => device.guides[id]?.slug === slug)) device.list = list
  writeDevice(deps.storage, device)

  const copies = Object.values(device.guides)
  await deps.prune({
    pages: [SHELL_PATH, ...copies.map((copy) => `/${copy.slug}`)],
    assets: [...new Set([...(device.shell?.assets ?? []), ...copies.flatMap((c) => c.assets)])],
  })
  progress(device, null)
  return device
}

/** El interruptor «Sin conexión en este dispositivo». Apagado, borra las copias y el worker. */
export async function switchDevice(on: boolean, deps: SyncDeps): Promise<OfflineDevice> {
  if (!on) await Promise.all([deps.clear(), deps.unregister()])
  const device: OfflineDevice = on ? { ...readDevice(deps.storage), on } : { on, guides: {} }
  writeDevice(deps.storage, device)
  return device
}
