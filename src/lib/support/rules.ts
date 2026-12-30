// Las reglas de los apoyos a Torre que dan Premium: las donaciones de Ko-fi. Funciones puras, sin
// base ni reloj.

/** El plan de los derechos que da un apoyo (`member_entitlement.plan`). */
export const SUPPORT_PLAN = 'apoyo'

export const SUPPORT_DAYS = 30
export const DAY_MS = 24 * 60 * 60 * 1000

/** El mínimo de Ko-fi, en euros, la moneda de la página de Torre: el que él pone allí. */
export const MIN_CENTS = 400
const MIN_CURRENCY = 'EUR'

/** Cuánto espera un pago de Ko-fi a que aparezca su cuenta. */
export const KOFI_KEEP_DAYS = 90

/** Si el importe llega al mínimo, o `null` en una moneda que no se convierte: lo decide el panel. */
export function reachesMinimum(cents: number, currency: string): boolean | null {
  return currency === MIN_CURRENCY ? cents >= MIN_CENTS : null
}

/**
 * Hasta cuándo da Premium un apoyo: 30 días más sobre el que ya tiene (`current`, su fin más
 * tardío) o, si no tiene o ese fin ya pasó, desde que se da: antes no pudo usarlos.
 */
export const supportEnd = (current: Date | null, now: Date): Date =>
  new Date(Math.max(current?.getTime() ?? 0, now.getTime()) + SUPPORT_DAYS * DAY_MS)
