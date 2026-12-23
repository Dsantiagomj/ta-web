// Con el espacio de nombres, como src/lib/checklists/published.ts: `pnpm migrate` carga la
// configuración de Payload fuera de Next, donde @sentry/nextjs no da exportaciones con nombre.
import * as Sentry from '@sentry/nextjs'

// Vaciar el HTML de la CDN de Railway al publicar (AGENTS.md, Revalidate on publish). La CDN
// guarda cada página un día (`revalidate` de las páginas) y no sabe nada de lo que se guarda en
// el panel: caducar una etiqueta de Next renueva el servidor, pero la copia de la CDN seguiría
// sirviendo la versión vieja. Railway no vacía una sola página, solo todo el HTML del servicio
// (los scripts, estilos e imágenes se quedan), así que los guardados seguidos comparten un solo
// vaciado: cada guardado lo aplaza hasta CDN_PURGE_DELAY_MS después de él, y guardar sin parar
// no lo aplaza más de CDN_PURGE_MAX_WAIT_MS (si entonces el último guardado no ha esperado lo
// suyo, tiene otro vaciado detrás).
//
// La espera deja que Next aplique la etiqueta caducada, que lo hace al acabar la petición del
// guardado o su after(): si la CDN pidiera la página antes, guardaría la vieja un día. Cada
// nodo de la CDN se entera del vaciado en unos 10 segundos.
//
// Solo hay CDN en producción. Sin CDN_PURGE_TOKEN (un token del proyecto de Railway del entorno
// production) o sin los ids que Railway pone en cada servicio, no se llama a nada: en local, en
// dev, en CI y en los scripts. Un vaciado que falla va a Sentry y se reintenta una vez
// CDN_PURGE_RETRY_MS después; si vuelve a fallar, lo publicado sale con el siguiente guardado, al
// desplegar o en un día como mucho. Lo pendiente vive solo en este proceso (el vaciado que espera y
// el reintento), así que cada arranque vacía la CDN una vez (src/instrumentation.ts): un despliegue
// o una caída entre medias no deja páginas viejas. Por eso el token tiene que estar en Railway
// antes de desplegar este código.

/** Medio minuto tras el último guardado: lo que tarda en salir lo publicado, más los ~10 s de la CDN. */
export const CDN_PURGE_DELAY_MS = 30_000

/** Guardar sin parar no aplaza el vaciado más de cinco minutos. */
export const CDN_PURGE_MAX_WAIT_MS = 5 * 60_000

/** Un vaciado que falla se reintenta una vez, un minuto después. */
export const CDN_PURGE_RETRY_MS = 60_000

export const RAILWAY_GRAPHQL_URL = 'https://backboard.railway.com/graphql/v2'

const REQUEST_TIMEOUT_MS = 10_000

const PURGE_MUTATION =
  'mutation PurgeHtml($input: PurgeServiceCacheInput!) { purgeServiceCache(input: $input) }'

export interface CdnPurgeConfig {
  token: string
  serviceId: string
  environmentId: string
}

/** Lo que hace falta para vaciar la CDN, o null si falta algo y no hay que hacer nada. */
export function cdnPurgeConfig(env: Record<string, string | undefined>): CdnPurgeConfig | null {
  const token = env.CDN_PURGE_TOKEN?.trim()
  const serviceId = env.RAILWAY_SERVICE_ID?.trim()
  const environmentId = env.RAILWAY_ENVIRONMENT_ID?.trim()
  if (!token || !serviceId || !environmentId) return null
  return { token, serviceId, environmentId }
}

interface PurgerOptions {
  config: CdnPurgeConfig | null
  delayMs?: number
  fetch?: typeof globalThis.fetch
  report?: (message: string) => void
}

const reportToSentry = (message: string) => {
  console.error(message)
  Sentry.captureMessage(message, {
    level: 'error',
    fingerprint: ['cdn-purge-failed'],
    tags: { area: 'cdn-purge' },
  })
}

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createCdnPurger({
  config,
  delayMs = CDN_PURGE_DELAY_MS,
  fetch = globalThis.fetch,
  report: reportFailure = reportToSentry,
}: PurgerOptions) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let firstAt = 0
  let lastAt = 0

  // Avisar nunca falla hacia fuera: el vaciado corre suelto (sin await) y un error aquí sería
  // una promesa rechazada sin atender.
  const report = (message: string) => {
    try {
      reportFailure(message)
    } catch {
      // Sin Sentry ni consola no queda dónde avisar.
    }
  }

  /** Pide el vaciado y dice si Railway lo confirmó; lo que falla lo avisa. */
  async function purge(target: CdnPurgeConfig): Promise<boolean> {
    try {
      const response = await fetch(RAILWAY_GRAPHQL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Project-Access-Token': target.token },
        body: JSON.stringify({
          query: PURGE_MUTATION,
          variables: {
            input: {
              serviceId: target.serviceId,
              environmentId: target.environmentId,
              scope: 'HTML',
            },
          },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
      if (!response.ok) {
        report(`CDN purge failed: Railway answered HTTP ${response.status}`)
        return false
      }
      const body = (await response.json()) as {
        data?: { purgeServiceCache?: boolean } | null
        errors?: { message?: string }[]
      }
      if (body.data?.purgeServiceCache === true) return true
      const messages = (body.errors ?? []).map((error) => error.message).join('; ')
      report(`CDN purge failed: ${messages || 'Railway did not confirm it'}`)
    } catch (error) {
      report(`CDN purge failed: ${errorText(error)}`)
    }
    return false
  }

  /** Un intento y, si falla, un reintento; ninguno lanza. */
  async function purgeWithRetry(target: CdnPurgeConfig): Promise<void> {
    if (await purge(target)) return
    const retry = setTimeout(() => void purge(target), CDN_PURGE_RETRY_MS)
    retry.unref?.()
  }

  function arm(target: CdnPurgeConfig, waitMs: number): void {
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(() => fire(target), Math.max(0, waitMs))
    // Un vaciado pendiente no mantiene vivo el proceso (las pruebas, un apagado).
    timer.unref?.()
  }

  function fire(target: CdnPurgeConfig): void {
    // Antes de pedirlo: un guardado mientras la petición va de camino programa otro.
    timer = undefined
    void purgeWithRetry(target)
    // Si lo disparó el máximo, el último guardado no ha esperado lo suyo: otro vaciado detrás.
    const now = Date.now()
    if (lastAt + delayMs > now) {
      firstAt = now
      arm(target, lastAt + delayMs - now)
    }
  }

  return {
    /** Programa un vaciado del HTML, o aplaza el que ya está programado. */
    schedule(): void {
      if (!config) return
      const now = Date.now()
      if (timer === undefined) firstAt = now
      lastAt = now
      arm(config, Math.min(lastAt + delayMs, firstAt + CDN_PURGE_MAX_WAIT_MS) - now)
    },
  }
}

let processPurger: ReturnType<typeof createCdnPurger> | undefined

/** El vaciado de este proceso, con la configuración de su entorno. */
export function scheduleCdnPurge(): void {
  processPurger ??= createCdnPurger({ config: cdnPurgeConfig(process.env) })
  processPurger.schedule()
}
