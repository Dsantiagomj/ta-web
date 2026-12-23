import {
  answerLookup,
  indexLookup,
  type SlugAnswer,
  type SlugIndex,
  type SlugLookup,
} from './known-slugs'

// La lista de direcciones (readSlugLookup), ya indexada y en memoria, para que el proxy responda
// sin llamar a /slug-conocido ni leer el JSON de la caché de Next en cada petición.
//
// Vive en globalThis: `next start` ejecuta el proxy y las rutas en el mismo proceso, pero los
// compila por separado, así que una variable de módulo sería una copia distinta en cada lado. El
// proxy no puede leer la caché él mismo: sin una ruta alrededor, unstable_cache no refresca lo
// caducado, y tendría que cargar un segundo Payload. Por eso la llena la ruta /slug-conocido, a la
// que el proxy sigue llamando cuando no hay copia.
//
// Guardar en el panel la tira en el acto (dropSlugSnapshot, desde
// src/collections/revalidate-guides.ts). Next no aplica la etiqueta caducada hasta que acaba la
// petición del guardado: lo que se lea antes puede ser aún la lista vieja, así que durante
// SNAPSHOT_HOLD_MS no se guarda ninguna y cada visita pregunta a la ruta.

/**
 * Cuánto vale una copia. Lo que se escribe fuera del servidor no avisa: la copia no puede alargar
 * lo que ya tarda en verse por la caché de Next (un día), y si algo se escapara, dura un minuto.
 */
export const SNAPSHOT_MAX_AGE_MS = 60_000

/** Cuánto se espera tras un guardado para volver a copiar: más de lo que tarda su petición. */
export const SNAPSHOT_HOLD_MS = 60_000

interface Shared {
  index: SlugIndex | null
  freshUntil: number
  heldUntil: number
}

const KEY = Symbol.for('ta-web.slug-snapshot')
const store = globalThis as typeof globalThis & { [KEY]?: Shared }

const shared = (): Shared => (store[KEY] ??= { index: null, freshUntil: 0, heldUntil: 0 })

/** Qué responde /<slug> según la copia, o null si no hay ninguna al día: hay que preguntar. */
export function snapshotAnswer(slug: string): SlugAnswer | null {
  const state = shared()
  if (!state.index) return null
  if (performance.now() >= state.freshUntil) {
    state.index = null
    return null
  }
  return answerLookup(state.index, slug)
}

/**
 * Lee la lista, la indexa y la deja para el proxy, salvo que un guardado la haya podido cambiar
 * desde que empezó la lectura. Si la lectura falla, el error sale y no se guarda nada.
 */
export async function refreshSlugSnapshot(load: () => Promise<SlugLookup>): Promise<SlugIndex> {
  const startedAt = performance.now()
  const index = indexLookup(await load())
  const state = shared()
  if (startedAt >= state.heldUntil) {
    state.index = index
    state.freshUntil = startedAt + SNAPSHOT_MAX_AGE_MS
  }
  return index
}

/** Un guardado puede haber cambiado las direcciones: la copia ya no vale. */
export function dropSlugSnapshot(): void {
  const state = shared()
  state.index = null
  state.heldUntil = performance.now() + SNAPSHOT_HOLD_MS
}

/** Como recién arrancado, para las pruebas. */
export function clearSlugSnapshot(): void {
  delete store[KEY]
}
