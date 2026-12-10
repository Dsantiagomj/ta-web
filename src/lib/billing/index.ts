// Punto de entrada del cobro (PAY-1). `getBilling` elige el proveedor por entorno y dice
// con claridad si el cobro está apagado o mal configurado, en vez de lanzar al importar:
// la web y la beta cerrada funcionan sin cuenta de comerciante (concesiones manuales).
import { createPaddleAdapter } from './paddle'
import { createPolarAdapter } from './polar'
import type { BillingAdapter, BillingProvider } from './types'

export type {
  BillingAdapter,
  BillingEvent,
  BillingProvider,
  CheckoutInput,
  IgnoredEvent,
  PortalInput,
  SubscriptionEvent,
  WebhookInput,
  WebhookVerification,
} from './types'

export type BillingResolution =
  | { state: 'off' }
  | { state: 'invalid'; reason: string }
  | { state: 'misconfigured'; provider: BillingProvider; missing: string[] }
  | { state: 'ready'; adapter: BillingAdapter }

type Env = Readonly<Record<string, string | undefined>>

function read(env: Env, name: string): string {
  return (env[name] ?? '').trim()
}

/**
 * Lee `BILLING_PROVIDER` (`polar` | `paddle`; vacío = cobro apagado) y los secretos del
 * proveedor. Nunca devuelve los valores, solo los nombres que faltan.
 */
export function getBilling(env: Env = process.env, fetchImpl?: typeof fetch): BillingResolution {
  const choice = read(env, 'BILLING_PROVIDER').toLowerCase()
  if (choice === '') return { state: 'off' }

  if (choice === 'polar') {
    const accessToken = read(env, 'POLAR_ACCESS_TOKEN')
    const webhookSecret = read(env, 'POLAR_WEBHOOK_SECRET')
    const missing = [
      ...(accessToken ? [] : ['POLAR_ACCESS_TOKEN']),
      ...(webhookSecret ? [] : ['POLAR_WEBHOOK_SECRET']),
    ]
    if (missing.length > 0) return { state: 'misconfigured', provider: 'polar', missing }
    return {
      state: 'ready',
      adapter: createPolarAdapter({
        accessToken,
        webhookSecret,
        server: read(env, 'POLAR_SERVER').toLowerCase() === 'sandbox' ? 'sandbox' : 'production',
        fetch: fetchImpl,
      }),
    }
  }

  if (choice === 'paddle') {
    const apiKey = read(env, 'PADDLE_API_KEY')
    const webhookSecret = read(env, 'PADDLE_WEBHOOK_SECRET')
    const missing = [
      ...(apiKey ? [] : ['PADDLE_API_KEY']),
      ...(webhookSecret ? [] : ['PADDLE_WEBHOOK_SECRET']),
    ]
    if (missing.length > 0) return { state: 'misconfigured', provider: 'paddle', missing }
    return {
      state: 'ready',
      adapter: createPaddleAdapter({
        apiKey,
        webhookSecret,
        environment:
          read(env, 'PADDLE_ENVIRONMENT').toLowerCase() === 'sandbox' ? 'sandbox' : 'production',
        fetch: fetchImpl,
      }),
    }
  }

  return { state: 'invalid', reason: 'BILLING_PROVIDER debe ser polar o paddle' }
}
