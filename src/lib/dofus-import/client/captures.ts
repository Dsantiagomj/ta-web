// Las capturas que sube el jugador y su cola de lectura, fuera de React: leer tarda y sigue
// mientras se añaden y se quitan otras. La isla la lee con useSyncExternalStore.
import type { CaptureRead } from '../read'

export interface Capture {
  id: number
  file: File
  /** La miniatura (`blob:`): se suelta al quitarla. */
  url: string
  state: 'queued' | 'reading' | 'done' | 'failed'
  read?: CaptureRead
  /** El jugador dijo que la pestaña que no se ve es la buena. */
  accepted?: boolean
}

export interface Reader {
  /** Cuántas lee a la vez. */
  readers: number
  read: (image: Blob, slot: number) => Promise<CaptureRead>
  close: () => void
}

export type CaptureStore = ReturnType<typeof captureStore>

/** Los avisos que el jugador puede resolver diciendo que sí. */
export const ASKS: ReadonlySet<string> = new Set(['no-tab', 'no-scope'])

/** Si lo que se leyó de una captura vale para el resultado. */
export function counts({ state, read, accepted }: Capture): boolean {
  if (state !== 'done' || !read || read.kind === 'unknown') return false
  return !read.issue || (accepted === true && ASKS.has(read.issue))
}

const isWaiting = ({ state }: Capture) => state === 'queued' || state === 'reading'
export const pendingOf = (captures: readonly Capture[]) => captures.filter(isWaiting).length

/** Lo pegado siempre se llama «image.png»: ahí solo distinguen el tamaño y la hora. */
const keyOf = ({ name, size, lastModified }: File) => `${name}|${size}|${lastModified}`

export function captureStore(load: () => Promise<Reader>) {
  let captures: readonly Capture[] = []
  let nextId = 1
  let reader: Promise<Reader> | null = null
  const busy = new Set<number>()
  const listeners = new Set<() => void>()

  const set = (next: readonly Capture[]) => {
    captures = next
    for (const listener of listeners) listener()
  }
  const update = (id: number, change: Partial<Capture>) =>
    set(captures.map((capture) => (capture.id === id ? { ...capture, ...change } : capture)))

  async function run() {
    let loaded: Reader
    try {
      loaded = await (reader ??= load())
    } catch {
      // Sin lector no se lee ninguna: el siguiente intento lo vuelve a pedir.
      reader = null
      set(captures.map((c) => (c.state === 'queued' ? { ...c, state: 'failed' as const } : c)))
      return
    }
    for (let slot = 0; slot < loaded.readers; slot++) if (!busy.has(slot)) void drain(loaded, slot)
  }

  async function drain(loaded: Reader, slot: number) {
    busy.add(slot)
    for (;;) {
      const next = captures.find(({ state }) => state === 'queued')
      if (!next) break
      update(next.id, { state: 'reading' })
      try {
        update(next.id, { read: await loaded.read(next.file, slot), state: 'done' })
      } catch (error) {
        console.error('No se pudo leer la captura', error)
        update(next.id, { state: 'failed' })
      }
    }
    busy.delete(slot)
  }

  return {
    get: () => captures,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    /** Añade las imágenes que no estaban y las pone a leer. */
    add(files: Iterable<File>) {
      const known = new Set(captures.map(({ file }) => keyOf(file)))
      const added: Capture[] = []
      let repeated = 0
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue
        if (known.has(keyOf(file))) {
          repeated += 1
          continue
        }
        known.add(keyOf(file))
        added.push({ id: nextId++, file, url: URL.createObjectURL(file), state: 'queued' })
      }
      if (added.length > 0) {
        set([...captures, ...added])
        void run()
      }
      return { added: added.length, repeated }
    },
    retry(id: number) {
      update(id, { state: 'queued' })
      void run()
    },
    accept: (id: number) => update(id, { accepted: true }),
    remove(id: number) {
      const gone = captures.find((capture) => capture.id === id)
      if (gone) URL.revokeObjectURL(gone.url)
      set(captures.filter((capture) => capture !== gone))
    },
    clear() {
      for (const { url } of captures) URL.revokeObjectURL(url)
      set([])
    },
    /** Al salir de la página: los lectores ocupan memoria. Si se vuelve a usar, carga otros. */
    close() {
      for (const { url } of captures) URL.revokeObjectURL(url)
      captures = []
      // Si no llegó a cargar, no hay nada que cerrar.
      reader?.then((loaded) => loaded.close()).catch(() => undefined)
      reader = null
    },
  }
}
