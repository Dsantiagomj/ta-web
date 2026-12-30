// Quién es Premium (ENT-1). Función pura sobre las filas de `member_entitlement`: no lee la
// base ni el reloj, así que la usan por igual los manejadores de ruta, `/api/me` y las
// pruebas. Solo la importan rutas dinámicas, nunca una página ISR (AGENTS.md).

/**
 * Estado de una fila de `member_entitlement`:
 * - `active`: vigente; sin fecha de fin (concesión manual) o con el fin por llegar.
 * - `canceled`: la suscripción no se renueva, pero lo pagado dura hasta el fin del periodo.
 * - `past_due`: la renovación falló; hay gracia unos días tras el fin del periodo.
 * - `revoked`: corta el acceso al instante (reembolso o retirada manual), quede periodo o no.
 * Un acceso que se acabó no necesita estado propio: es una fila `active` con el fin pasado.
 */
export const ENTITLEMENT_STATUSES = ['active', 'canceled', 'past_due', 'revoked'] as const
export type EntitlementStatus = (typeof ENTITLEMENT_STATUSES)[number]

/** De dónde viene la fila: concesión manual del panel, el proveedor de pagos o un apoyo a Torre. */
export const ENTITLEMENT_SOURCES = ['manual', 'polar', 'paddle', 'kofi'] as const
export type EntitlementSource = (typeof ENTITLEMENT_SOURCES)[number]

/** Cuánto sigue siendo Premium quien tiene el cobro fallido, desde el fin del periodo. */
export const PAST_DUE_GRACE_MS = 3 * 24 * 60 * 60 * 1000

export type Entitlement = {
  status: EntitlementStatus
  // Drizzle entrega un Date, pero una fila leída con SQL crudo o JSON llega como texto ISO.
  currentPeriodEnd: Date | string | null
}

function grantsAccess({ status, currentPeriodEnd }: Entitlement, now: number): boolean {
  if (currentPeriodEnd === null) return status === 'active'
  const end = new Date(currentPeriodEnd).getTime()
  // Una fecha de fin ilegible no da acceso: mejor cerrar que lanzar un error o conceder para siempre.
  if (Number.isNaN(end)) return false
  switch (status) {
    case 'active':
    case 'canceled':
      return now < end
    case 'past_due':
      return now < end + PAST_DUE_GRACE_MS
    case 'revoked':
      return false
  }
}

/** Premium si alguna fila da acceso en `now`; en el instante exacto del fin ya no. */
export function isPremium(entitlements: readonly Entitlement[], now: Date): boolean {
  return entitlements.some((entitlement) => grantsAccess(entitlement, now.getTime()))
}

/** Hasta cuándo es Premium en `now`: el fin más tardío, o `null` si no lo es o no tiene fin. */
export function premiumEndsAt(entitlements: readonly Entitlement[], now: Date): Date | null {
  const valid = entitlements.filter((entitlement) => grantsAccess(entitlement, now.getTime()))
  if (valid.length === 0 || valid.some(({ currentPeriodEnd }) => currentPeriodEnd === null)) {
    return null
  }
  return new Date(
    Math.max(...valid.map(({ currentPeriodEnd }) => new Date(currentPeriodEnd!).getTime())),
  )
}

/**
 * Cuándo dejó de ser Premium quien ya no lo es: el fin más tardío de sus filas (0 si ninguna lo
 * dice). Una revocada se acabó al revocarla, no en el fin que tenía apuntado.
 */
export function premiumEndedAt(
  rows: readonly (Entitlement & { updatedAt: Date | string | null })[],
): number {
  const time = (value: Date | string | null) => (value === null ? NaN : new Date(value).getTime())
  return Math.max(
    0,
    ...rows.map(({ status, currentPeriodEnd, updatedAt }) => {
      const end = time(currentPeriodEnd)
      if (status === 'past_due') return end + PAST_DUE_GRACE_MS || 0
      if (status !== 'revoked') return end || 0
      const revoked = time(updatedAt) || 0
      return Number.isNaN(end) ? revoked : Math.min(end, revoked)
    }),
  )
}
