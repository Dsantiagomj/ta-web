// Lo que este dispositivo guardó sin conexión (PREM-14, S25), en localStorage: si el
// interruptor «Sin conexión en este dispositivo» está encendido y qué copia tiene de cada guía
// guardada (por id de guía: el slug puede cambiar). La lista de verdad vive en la cuenta.

import { OFFLINE_KEY } from '@/lib/browser-storage/keys'
import {
  jsonText,
  localStore,
  readKey,
  readText,
  removeKey,
  writeKey,
  type StorageLike,
  type StoredKey,
} from '@/lib/browser-storage/storage'

export { OFFLINE_KEY }
/** El evento de `window` cuando cambia: lo escuchan el botón «Guardar» y las páginas. */
export const OFFLINE_CHANGED_EVENT = 'ta-web:offline-changed'
/** El evento de `window` para pedir una sincronización (al guardar, quitar o encender). */
export const OFFLINE_SYNC_EVENT = 'ta-web:offline-sync'

export type OfflineCopy = { at: number; assets: string[] }
export type OfflineGuideCopy = OfflineCopy & { slug: string; title: string }

export type OfflineDevice = {
  on: boolean
  /** La copia de /sin-conexion, la página que sale sin red cuando la guía no está guardada. */
  shell?: OfflineCopy
  guides: Record<string, OfflineGuideCopy>
  /** La lista de la cuenta con la que quedó al día (`saved.key` de /api/me); sin ella, no se sabe. */
  list?: string
}

const deviceKey: StoredKey<OfflineDevice> = {
  name: OFFLINE_KEY,
  parse: jsonText((raw) => {
    if (!raw || typeof raw !== 'object') return { on: true, guides: {} }
    const { on, shell, guides, list } = raw as Partial<OfflineDevice>
    return {
      on: on !== false,
      ...(shell ? { shell } : {}),
      guides: guides && typeof guides === 'object' ? guides : {},
      ...(typeof list === 'string' ? { list } : {}),
    }
  }),
  text: JSON.stringify,
}

/** El estado guardado; sin nada (o con algo roto), encendido y vacío. */
export const readDevice = (storage: Pick<StorageLike, 'getItem'>): OfflineDevice =>
  readKey(storage, deviceKey)

/**
 * El localStorage del navegador sin que nada lance: con el almacenamiento bloqueado, hasta leer
 * `window.localStorage` lanza (SecurityError), y entonces no se guarda nada.
 */
export function browserStorage(): StorageLike {
  return {
    getItem: (key) => localStore()?.getItem(key) ?? null,
    setItem: (key, value) => localStore()?.setItem(key, value),
    removeItem: (key) => localStore()?.removeItem(key),
  }
}

/** Si el dispositivo guarda algo sin conexión; con el almacenamiento bloqueado, no. */
export const hasOfflineState = (
  storage: Pick<StorageLike, 'getItem'> | null = localStore(),
): boolean => readText(storage, OFFLINE_KEY) != null

/** Si este navegador tiene la copia de alguna guía; con el almacenamiento bloqueado, no. */
export const hasOfflineGuides = (): boolean =>
  Object.keys(readDevice(browserStorage()).guides).length > 0

export function writeDevice(storage: StorageLike, device: OfflineDevice): void {
  // Sin espacio o en modo privado: la próxima sincronización lo intenta otra vez.
  writeKey(storage, deviceKey, device)
}

export function forgetDevice(storage: StorageLike): void {
  removeKey(storage, OFFLINE_KEY)
}
