// La única puerta al almacenamiento del navegador (SA-43). Leer o escribir puede lanzar: bloqueado
// (modo privado estricto, cookies apagadas) hasta mirar `window.localStorage` lanza, y lleno lanza
// al escribir. Aquí se atrapa todo y quien llama decide con el resultado; fuera de esta carpeta
// nadie toca `localStorage` ni `sessionStorage` (lo mira tests/unit/browser-storage.test.ts).

/** Lo que se usa de un almacén. Las pruebas pasan uno de mentira. */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** `quota`: no cabe. `unavailable`: el navegador no deja guardar nada. */
export type WriteResult = 'ok' | 'quota' | 'unavailable'

/** El `localStorage` de una ventana, o `null` si el navegador no lo deja ni mirar. */
export function localStore(win: Window = window): Storage | null {
  try {
    return win.localStorage
  } catch {
    return null
  }
}

/** Lo mismo con `sessionStorage`: solo esta pestaña, y se va al cerrarla. */
export function sessionStore(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

/** El texto guardado; `null` si no hay nada y `undefined` si no se pudo leer. */
export function readText(
  storage: Pick<StorageLike, 'getItem'> | null,
  key: string,
): string | null | undefined {
  try {
    return storage?.getItem(key)
  } catch {
    return undefined
  }
}

/**
 * El `localStorage` buscado en cada uso, para lo que vive mientras la página esté abierta. Leer y
 * escribir lanzan si el navegador no deja: el progreso lo necesita, porque «no se pudo leer» no
 * puede pasar por «no hay nada» (`followProgress`, `updateProgress`).
 */
export const pageStorage: Pick<StorageLike, 'getItem' | 'setItem'> = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, text) => window.localStorage.setItem(key, text),
}

/** Lo mismo, pero leer nunca lanza: bloqueado, no hay nada. */
export const safeStorage: Pick<StorageLike, 'getItem' | 'setItem'> = {
  getItem: (key) => readText(pageStorage, key) ?? null,
  setItem: pageStorage.setItem,
}

const isQuota = (error: unknown): boolean => {
  const name = (error as { name?: unknown } | null)?.name
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED'
}

/** Guarda un texto. Si no se puede, lo que hubiera sigue como estaba. */
export function writeText(
  storage: Pick<StorageLike, 'setItem'> | null,
  key: string,
  text: string,
): WriteResult {
  if (!storage) return 'unavailable'
  try {
    storage.setItem(key, text)
    return 'ok'
  } catch (error) {
    return isQuota(error) ? 'quota' : 'unavailable'
  }
}

/** Borra una clave; `false` si el navegador no deja. */
export function removeKey(storage: Pick<StorageLike, 'removeItem'> | null, key: string): boolean {
  try {
    storage?.removeItem(key)
    return storage !== null
  } catch {
    return false
  }
}

/** Los nombres de todo lo guardado; ninguno si no se puede mirar. */
export function storedKeys(storage: Storage | null): string[] {
  try {
    return storage ? Object.keys(storage) : []
  } catch {
    return []
  }
}

/** Una clave con el formato de su valor. */
export interface StoredKey<T> {
  readonly name: string
  /** El valor de un texto guardado; lo que no se entiende, y nada, valen como vacío. Nunca lanza. */
  readonly parse: (text: string | null) => T
  readonly text: (value: T) => string
}

/** `parse` para lo guardado en JSON: `read` recibe lo que haya, `null` si no hay o está roto. */
export const jsonText =
  <T>(read: (raw: unknown) => T) =>
  (text: string | null): T => {
    let raw: unknown = null
    try {
      raw = JSON.parse(text ?? 'null')
    } catch {
      // Roto: como si no hubiera nada.
    }
    return read(raw)
  }

export const readKey = <T>(storage: Pick<StorageLike, 'getItem'> | null, key: StoredKey<T>): T =>
  key.parse(readText(storage, key.name) ?? null)

export const writeKey = <T>(
  storage: Pick<StorageLike, 'setItem'> | null,
  key: StoredKey<T>,
  value: T,
): WriteResult => writeText(storage, key.name, key.text(value))
