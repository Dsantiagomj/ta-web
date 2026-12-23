// Lo que este dispositivo guardó sin conexión (PREM-14, S25), en localStorage: si el
// interruptor «Sin conexión en este dispositivo» está encendido y qué copia tiene de cada guía
// guardada (por id de guía: el slug puede cambiar). La lista de verdad vive en la cuenta.

/** La clave en localStorage. */
export const OFFLINE_KEY = 'ta-web:offline'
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
}

export type StorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const EMPTY: OfflineDevice = { on: true, guides: {} }

/** El estado guardado; sin nada (o con algo roto), encendido y vacío. */
export function readDevice(storage: StorageLike): OfflineDevice {
  try {
    const raw = storage.getItem(OFFLINE_KEY)
    const parsed = raw ? (JSON.parse(raw) as Partial<OfflineDevice>) : null
    if (!parsed || typeof parsed !== 'object') return { ...EMPTY, guides: {} }
    return {
      on: parsed.on !== false,
      ...(parsed.shell ? { shell: parsed.shell } : {}),
      guides: parsed.guides && typeof parsed.guides === 'object' ? parsed.guides : {},
    }
  } catch {
    return { ...EMPTY, guides: {} }
  }
}

/**
 * El localStorage del navegador sin que nada lance: con el almacenamiento bloqueado, hasta leer
 * `window.localStorage` lanza (SecurityError), y entonces no se guarda nada.
 */
export function browserStorage(): StorageLike {
  const storage = (): Storage | null => {
    try {
      return window.localStorage
    } catch {
      return null
    }
  }
  return {
    getItem: (key) => storage()?.getItem(key) ?? null,
    setItem: (key, value) => storage()?.setItem(key, value),
    removeItem: (key) => storage()?.removeItem(key),
  }
}

/** Si el dispositivo guarda algo sin conexión; con el almacenamiento bloqueado, no. */
export function hasOfflineState(storage: Pick<StorageLike, 'getItem'> = browserStorage()): boolean {
  try {
    return storage.getItem(OFFLINE_KEY) !== null
  } catch {
    return false
  }
}

/** Si este navegador tiene la copia de alguna guía; con el almacenamiento bloqueado, no. */
export const hasOfflineGuides = (): boolean =>
  Object.keys(readDevice(browserStorage()).guides).length > 0

export function writeDevice(storage: StorageLike, device: OfflineDevice): void {
  try {
    storage.setItem(OFFLINE_KEY, JSON.stringify(device))
  } catch {
    // Sin espacio o en modo privado: la próxima sincronización lo intenta otra vez.
  }
}

export function forgetDevice(storage: StorageLike): void {
  try {
    storage.removeItem(OFFLINE_KEY)
  } catch {
    // Igual que arriba.
  }
}
