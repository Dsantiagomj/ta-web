import * as Sentry from '@sentry/nextjs'

// Sentry solo en el servidor (runtime de Node). No hay SDK de navegador
// (instrumentation-client.ts), ni replay ni feedback: las guías no llevan más JavaScript
// de cliente que el shell y Lighthouse vigila un presupuesto de 155 KB (AGENTS.md). Si
// más adelante hacen falta los errores del navegador, se puede cargar el SDK de
// navegador de forma diferida, fuera de las guías.
//
// Tampoco hay runtime edge: el proxy de Next 16 corre en Node y ninguna ruta pide edge.

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  // Un error 5xx nunca se guarda en la CDN, aunque la ruta tenga su caché en next.config
  // (src/lib/site/error-cache.ts). Lo primero: vale para cualquier respuesta del proceso.
  const { neverCacheErrors } = await import('./lib/site/error-cache')
  neverCacheErrors()
  // Import dinámico: la puerta de dev usa node:crypto y no debe entrar en otro runtime.
  const { sentryServerOptions } = await import('./lib/monitoring/sentry')
  const options = sentryServerOptions(process.env)
  // Sin DSN o fuera de dev y production (local, CI) no se inicia y nada sale del proceso.
  if (options) Sentry.init(options)
  // Una configuración que dejaría una defensa apagada no arranca (src/lib/site/boot-checks.ts).
  // Next solo registra un error de register() y sigue respondiendo 500 a todo: se sale del
  // proceso para que el despliegue falle claro y el anterior siga sirviendo.
  const { assertSafeBoot } = await import('./lib/site/boot-checks')
  try {
    assertSafeBoot(process.env)
  } catch (error) {
    console.error(error)
    Sentry.captureException(error)
    await Sentry.flush(2000)
    process.exit(1)
  }
  // Un vaciado de la CDN programado, o el reintento de uno que falló, muere con su proceso: el
  // que arranca vacía una vez, haya o no algo pendiente (src/lib/site/cdn-purge.ts).
  const { scheduleCdnPurge } = await import('./lib/site/cdn-purge')
  scheduleCdnPurge()
}

// Errores de componentes de servidor, rutas y el proxy. Sin Sentry.init no hace nada.
export const onRequestError = Sentry.captureRequestError
