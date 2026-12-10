// Contrato del cobro (PAY-1). Una sola interfaz para Polar y Paddle: el resto del código
// (ruta del webhook, `/cuenta/suscripcion`, borrado de cuenta) habla con `BillingAdapter` y
// nunca con un proveedor. Los precios no viven aquí: `createCheckout` recibe el id del
// producto o precio ya resuelto desde la configuración (S6).
import type { EntitlementSource, EntitlementStatus } from '@/lib/members/entitlements'

/** Proveedores de cobro; coinciden con las fuentes de `member_entitlement` (ENT-1). */
export type BillingProvider = Extract<EntitlementSource, 'polar' | 'paddle'>

export type CheckoutInput = {
  /** Id del miembro: el proveedor lo devuelve en cada evento para enlazar el derecho. */
  memberId: string
  /** Id del producto (Polar) o del precio (Paddle), de la configuración. */
  priceId: string
  /**
   * Adónde vuelve el miembro tras pagar. Solo Polar lo usa (va en la petición). Paddle no lo
   * recibe: su API de transacciones no tiene ese campo y la vuelta la pone Paddle.js donde se
   * abre el pago (PAY-2). Por eso es opcional: quien lo pase con Paddle sabe que no viaja.
   */
  successUrl?: string
}

export type PortalInput = {
  memberId: string
  /** Id del cliente en el proveedor (`customerRef` de un evento). Paddle lo exige. */
  customerRef: string | null
}

export type WebhookInput = {
  headers: Headers
  /** El cuerpo crudo, byte a byte: reserializar el JSON invalida la firma. */
  body: string
  /** Solo para pruebas. */
  now?: Date
}

export type WebhookVerification =
  | { ok: true; eventId: string | null }
  | { ok: false; reason: 'missing_headers' | 'stale_timestamp' | 'bad_signature' }

/** Un evento del proveedor traducido al estado que ENT-1 guarda. */
export type SubscriptionEvent = {
  kind: 'subscription'
  provider: BillingProvider
  eventId: string | null
  status: EntitlementStatus
  subscriptionId: string
  customerRef: string | null
  /** El `memberId` de `createCheckout`; null si el evento no lo trae. */
  memberId: string | null
  /**
   * Fin del periodo pagado. Solo es null con `revoked`: para los demás estados un fin
   * ausente o ilegible se ignora, porque ENT-1 trata un fin null como concesión manual sin
   * caducidad.
   */
  currentPeriodEnd: Date | null
  /** Cuándo ocurrió el evento en el proveedor; PAY-2 descarta un `updated` posterior a `revoked`. */
  occurredAt: Date | null
}

/** Un evento que no cambia ningún derecho; el webhook lo responde 2xx sin hacer nada. */
export type IgnoredEvent = {
  kind: 'ignored'
  eventId: string | null
  reason: 'unknown_event' | 'malformed' | 'unsupported_status'
}

export type BillingEvent = SubscriptionEvent | IgnoredEvent

export type BillingAdapter = {
  provider: BillingProvider
  createCheckout(input: CheckoutInput): Promise<{ url: string }>
  portalUrl(input: PortalInput): Promise<{ url: string }>
  /** Programa el fin de la suscripción al acabar el periodo pagado; no revoca. */
  cancel(input: { subscriptionId: string }): Promise<void>
  /** Comprueba firma y marca de tiempo en tiempo constante. No lanza. */
  verifyWebhook(input: WebhookInput): WebhookVerification
  /**
   * Traduce el cuerpo ya verificado. No lanza: lo desconocido o roto vuelve como `ignored`.
   * `headerEventId` es el id que `verifyWebhook` devolvió.
   */
  parseEvent(body: string, headerEventId: string | null): BillingEvent
}
