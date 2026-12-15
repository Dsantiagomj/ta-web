// Con el espacio de nombres, como src/lib/checklists/published.ts: `pnpm migrate` carga la
// configuración de Payload fuera de Next, donde @sentry/nextjs no da exportaciones con nombre.
import * as Sentry from '@sentry/nextjs'

// Vaciar el HTML de la CDN de Railway al publicar (AGENTS.md, Revalidate on publish). La CDN
// guarda cada página un día (`revalidate` de las páginas) y no sabe nada de lo que se guarda en
// el panel: caducar una etiqueta de Next renueva el servidor, pero la copia de la CDN seguiría
// sirviendo la versión vieja. Railway no vacía una sola página, solo todo el HTML del servicio
// (los scripts, estilos e imágenes se quedan), así que los guardados seguidos comparten un solo
// vaciado: el primero lo programa para dentro de CDN_PURGE_DELAY_MS y los demás van en él.
//
// La espera también deja que Next aplique la etiqueta caducada, que lo hace al acabar la
// petición del guardado o su after(): si la CDN pidiera la página antes, guardaría la vieja.
// Cada nodo de la CDN se entera del vaciado en unos 10 segundos.
//
// Solo hay CDN en producción. Sin CDN_PURGE_TOKEN (un token del proyecto de Railway del entorno
// production) o sin los ids que Railway pone en cada servicio, no se llama a nada: en local, en
// dev, en CI y en los scripts. Un vaciado que falla va a Sentry y no se reintenta: lo publicado
// sale igual en un día como mucho, o con el siguiente guardado.

/** Medio minuto: lo que tarda en salir lo publicado, más los ~10 s de la CDN. */
export const CDN_PURGE_DELAY_MS = 30_000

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
  let scheduled = false

  // Avisar nunca falla hacia fuera: el vaciado corre suelto (sin await) y un error aquí sería
  // una promesa rechazada sin atender.
  const report = (message: string) => {
    try {
      reportFailure(message)
    } catch {
      // Sin Sentry ni consola no queda dónde avisar.
    }
  }

  async function purge(target: CdnPurgeConfig): Promise<void> {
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
        return
      }
      const body = (await response.json()) as {
        data?: { purgeServiceCache?: boolean } | null
        errors?: { message?: string }[]
      }
      if (body.data?.purgeServiceCache !== true) {
        const messages = (body.errors ?? []).map((error) => error.message).join('; ')
        report(`CDN purge failed: ${messages || 'Railway did not confirm it'}`)
      }
    } catch (error) {
      report(`CDN purge failed: ${errorText(error)}`)
    }
  }

  return {
    /** Programa un vaciado del HTML, o se suma al que ya está programado. */
    schedule(): void {
      if (!config || scheduled) return
      scheduled = true
      const timer = setTimeout(() => {
        // Antes de pedirlo: un guardado mientras la petición va de camino programa otro.
        scheduled = false
        void purge(config)
      }, delayMs)
      // Un vaciado pendiente no mantiene vivo el proceso (las pruebas, un apagado).
      timer.unref?.()
    },
  }
}

let processPurger: ReturnType<typeof createCdnPurger> | undefined

/** El vaciado de este proceso, con la configuración de su entorno. */
export function scheduleCdnPurge(): void {
  processPurger ??= createCdnPurger({ config: cdnPurgeConfig(process.env) })
  processPurger.schedule()
}
