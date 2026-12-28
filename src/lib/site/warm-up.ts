// Al arrancar en Railway, el proceso se pide a sí mismo lo más caro de leer (la portada, el índice
// de la búsqueda y las checklists) antes de recibir visitas: hasta que acaba, /api/health responde
// 503 y Railway deja sirviendo la versión anterior (docs/agents/nextjs.md, Cold start). Sin esto,
// las visitas llegaban todas juntas a una caché vacía y el sitio pasaba minutos caído.
//
// Solo ayuda cuando hay una versión anterior: al desplegar (`railway redeploy`, un release). Un
// `railway restart` para el proceso primero, y las visitas llegan mientras se prepara.
import * as Sentry from '@sentry/nextjs'

import { POSTER_PROGRESS_URL } from '../checklists/poster-progress-url'
import { setWarmingUp } from '../deploy/warming'
import { GUIDE_SEARCH_INDEX_URL } from '../search/guide-index'

/** Lo máximo que retiene un despliegue: la mitad de lo que espera Railway (healthcheckTimeout). */
export const WARM_UP_LIMIT_MS = 60_000

const RETRY_MS = 250

const HEALTH_PATH = '/api/health'

interface WarmUpOptions {
  env: Record<string, string | undefined>
  fetch?: typeof globalThis.fetch
  limitMs?: number
  retryMs?: number
}

/**
 * Prepara la caché; se marca al llamarla, antes de que el servidor escuche, y nunca lanza: lo que
 * falla o no llega a tiempo se lee cuando lo pida una visita. Fuera de Railway no hace nada: en
 * local y en CI, la caché se llenaría antes de sembrar los datos.
 */
export async function warmUp({
  env,
  fetch = globalThis.fetch,
  limitMs = WARM_UP_LIMIT_MS,
  retryMs = RETRY_MS,
}: WarmUpOptions): Promise<void> {
  if (!env.RAILWAY_ENVIRONMENT_ID?.trim()) return
  setWarmingUp(true)
  const origin = `http://127.0.0.1:${env.PORT?.trim() || 3000}`
  const startedAt = Date.now()
  const limit = new AbortController()

  /** Una a una, para no gastar todo el hilo en el propio arranque. */
  const read = async (path: string): Promise<string | null> => {
    try {
      const response = await fetch(origin + path, { signal: limit.signal, redirect: 'manual' })
      const body = await response.text()
      if (response.ok) return body
      console.warn(`Caché de arranque: ${path} respondió ${response.status}`)
    } catch (error) {
      if (!limit.signal.aborted) console.warn(`Caché de arranque: ${path} falló:`, error)
    }
    return null
  }

  const run = async () => {
    await listening(
      () => fetch(origin + HEALTH_PATH, { signal: limit.signal }),
      limit.signal,
      retryMs,
    )
    await read('/')
    await read(GUIDE_SEARCH_INDEX_URL)
    for (const path of checklistPaths(await read(POSTER_PROGRESS_URL))) {
      if (limit.signal.aborted) return
      await read(path)
    }
  }

  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<'late'>((resolve) => {
    timer = setTimeout(() => resolve('late'), limitMs)
  })
  try {
    if ((await Promise.race([run(), late])) === 'late') {
      limit.abort()
      Sentry.captureMessage('Warm-up did not finish in time', {
        level: 'warning',
        tags: { area: 'warm-up' },
      })
    }
    console.log(`Caché de arranque: ${Date.now() - startedAt} ms`)
  } finally {
    clearTimeout(timer)
    setWarmingUp(false)
  }
}

/** Pregunta hasta que el servidor escucha: el arranque va antes. Vale cualquier respuesta. */
async function listening(
  ask: () => Promise<Response>,
  signal: AbortSignal,
  retryMs: number,
): Promise<void> {
  while (!signal.aborted) {
    try {
      await (await ask()).text()
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, retryMs))
    }
  }
}

/** La página de cada checklist publicada, según lo que piden los carteles del índice. */
function checklistPaths(models: string | null): string[] {
  if (!models) return []
  try {
    return (JSON.parse(models) as { slug: string }[]).map(({ slug }) => `/${slug}`)
  } catch {
    return []
  }
}
