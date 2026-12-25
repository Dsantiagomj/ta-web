import * as SentryModule from '@sentry/nextjs'

import { sentryServerOptions } from './sentry'

// `payload run` carga el SDK como CommonJS y Node no ve sus exportaciones con nombre
// (captureException sale undefined): están en `default`.
const Sentry: typeof SentryModule =
  'default' in SentryModule ? (SentryModule.default as typeof SentryModule) : SentryModule

const FLUSH_MS = 5000

/**
 * Quién avisa a Sentry de los fallos de un script de `payload run`: esos scripts no pasan por
 * src/instrumentation.ts, así que inician el SDK aquí, con las mismas opciones (entorno, release
 * y limpieza de datos personales) que la web. Undefined si Sentry no debe arrancar: local, CI o
 * sin SENTRY_DSN. Espera al envío, porque el script sale del proceso justo después.
 */
export function scriptErrorReporter(
  script: string,
  env: Record<string, string | undefined> = process.env,
): ((error: unknown) => Promise<void>) | undefined {
  const options = sentryServerOptions(env)
  if (!options) return undefined
  const { beforeSend } = options
  Sentry.init({
    ...options,
    // Si la base no contesta, Payload rechaza además una promesa suya con `undefined`: un aviso
    // sin nada dentro, al lado del que lleva la causa.
    beforeSend: (event, hint) =>
      hint.originalException === undefined ? null : (beforeSend?.(event, hint) ?? null),
  })
  return async (error) => {
    Sentry.captureException(error, { tags: { script } })
    await Sentry.flush(FLUSH_MS)
  }
}
