// Lo que evita que un arranque tumbe el sitio (docs/agents/nextjs.md, Cold start): con la caché
// vacía, unstable_cache lanza una lectura por petición aunque todas pidan lo mismo. Las de una
// checklist gastan segundos de CPU; repetidas agotan el único hilo de Node, las conexiones
// caducan, no se guarda nada y los reintentos empiezan de cero.
import { AsyncLocalStorage } from 'node:async_hooks'

/**
 * Cuántos documentos (guías, checklists…) se leen a la vez. Leer uno pide decenas de consultas
 * juntas y el pool tiene 10 conexiones (src/payload.config.ts): con más, ninguna acaba antes y la
 * sesión, el progreso y las listas se quedan sin conexión.
 */
export const MAX_DOCUMENT_READS = 3

/**
 * Lo que se espera a una lectura. La que tarda más (una consulta colgada) sigue para quien ya la
 * esperaba, pero deja su sitio y quien pida lo mismo lee de nuevo: tres colgadas pararían las demás.
 */
export const READ_LIMIT_MS = 30_000

interface Flight {
  /** Cuántas veces se había caducado algo al empezar. */
  generation: number
  /** Alguien más la espera: el resultado se guarda también en texto, para darle su copia. */
  joined: boolean
  result: Promise<{ value: unknown; text?: string }>
}

interface SharedReads {
  flights: Map<string, Flight>
  reading: number
  queue: (() => void)[]
  /** Dentro de una lectura que ya tiene sitio. */
  inside: AsyncLocalStorage<true>
}

// En globalThis: Next puede cargar este módulo más de una vez, y la cola es de todo el proceso.
const store = globalThis as typeof globalThis & {
  /** Lo sube el cacheHandler cada vez que caduca una etiqueta (./compressed-cache.ts). */
  __taCacheGeneration?: number
  __taSharedReads?: SharedReads
}
const shared: SharedReads = (store.__taSharedReads ??= {
  flights: new Map(),
  reading: 0,
  queue: [],
  inside: new AsyncLocalStorage(),
})

/**
 * Lee una vez lo que varias peticiones piden al mismo tiempo. Quien llega cuando ya se está
 * leyendo espera ese resultado y recibe su propia copia. Si entretanto se publicó algo, no: lee de
 * nuevo, porque guardaría lo viejo con fecha de después de publicar y duraría un día.
 *
 * El valor tiene que poder viajar en JSON, como en unstable_cache. Dentro de la lectura de un
 * documento no espera a nadie: esa otra lectura podría estar en la cola esperando este sitio.
 */
export function sharedRead<T>(id: string, read: () => Promise<T>): Promise<T> {
  return share(id, (forget) => limited(read, forget))
}

/** Lo mismo para un documento, que además espera sitio para leerse, por orden de llegada. */
export function sharedDocumentRead<T>(id: string, read: () => Promise<T>): Promise<T> {
  return share(id, (forget) => inTurn(read, forget))
}

/** `start` lee, y llama a `forget` si nadie más debe esperar esa lectura. */
async function share<T>(id: string, start: (forget: () => void) => Promise<T>): Promise<T> {
  if (shared.inside.getStore()) return start(() => {})
  const generation = store.__taCacheGeneration ?? 0
  const current = shared.flights.get(id)
  if (current?.generation === generation) {
    current.joined = true
    const { value, text } = await current.result
    return (text === undefined ? value : JSON.parse(text)) as T
  }

  const flight: Flight = { generation, joined: false, result: undefined as never }
  // Solo la suya: tras una publicación puede haber otra en su lugar.
  const forget = () => {
    if (shared.flights.get(id) === flight) shared.flights.delete(id)
  }
  // Antes de leer: una lectura que falle en el acto ya la encuentra para quitarla.
  shared.flights.set(id, flight)
  flight.result = (async () => {
    try {
      const value = await start(forget)
      return { value, text: flight.joined ? JSON.stringify(value) : undefined }
    } finally {
      forget()
    }
  })()
  return (await flight.result).value as T
}

async function inTurn<T>(read: () => Promise<T>, forget: () => void): Promise<T> {
  // Lo que un documento lee por dentro va en su sitio.
  if (shared.inside.getStore()) return read()
  if (shared.reading < MAX_DOCUMENT_READS) shared.reading++
  // Quien acaba cede su sitio al siguiente, sin soltarlo.
  else await new Promise<void>((ready) => shared.queue.push(ready))
  let held = true
  const leave = () => {
    if (!held) return
    held = false
    const next = shared.queue.shift()
    if (next) next()
    else shared.reading--
  }
  try {
    return await limited(
      () => shared.inside.run(true, read),
      () => {
        forget()
        leave()
      },
    )
  } finally {
    leave()
  }
}

/** Llama a `late` si la lectura pasa de READ_LIMIT_MS; no la corta. */
async function limited<T>(read: () => Promise<T>, late: () => void): Promise<T> {
  const timer = setTimeout(late, READ_LIMIT_MS)
  timer.unref?.()
  try {
    return await read()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * La función que recibe unstable_cache, con un código fijo. Next mete en la clave el texto de la
 * función compilada, que cambia entre una página y una ruta de /api: cada checklist se leía y se
 * guardaba dos veces. Así solo cuenta la clave, y cada lectura necesita la suya
 * (tests/unit/cache-keys.test.ts).
 */
export function keyedRead<T>(read: () => Promise<T>): () => Promise<T> {
  return Object.assign(() => read(), { toString: () => 'ta-web' })
}
