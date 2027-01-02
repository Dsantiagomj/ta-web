// Las reglas de los apoyos a Torre que dan Premium: las donaciones de Ko-fi. Funciones puras, sin
// base ni reloj.

/** El plan de los derechos que da un apoyo (`member_entitlement.plan`). */
export const SUPPORT_PLAN = 'apoyo'

/** Lo que da un apoyo que no apuntó sus días: los de antes de que importara el importe. */
export const SUPPORT_DAYS = 30
export const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Cuánto Premium da cada importe, en euros, la moneda de la página de Torre en Ko-fi. El primero es
 * el mínimo que él pone allí. Cambiarlos cambia también los textos legales (src/lib/legal-texts/).
 */
export const SUPPORT_TIERS = [
  { cents: 400, days: SUPPORT_DAYS },
  { cents: 1000, days: 90 },
  { cents: 1900, days: 180 },
  { cents: 3600, days: 365 },
] as const
const CURRENCY = 'EUR'

/** Cuánto espera un pago de Ko-fi a que aparezca su cuenta. */
export const KOFI_KEEP_DAYS = 90

/**
 * Los días que da un importe: el escalón más alto al que llega y, con lo que sobra, los siguientes;
 * así nunca da menos que repartido en varias donaciones pequeñas. 0 si no llega al mínimo y `null` en
 * otra moneda, que no se convierte: lo decide el panel.
 */
export function supportDays(cents: number | null, currency: string | null): number | null {
  if (cents === null || currency !== CURRENCY) return null
  let left = cents
  let days = 0
  for (const tier of [...SUPPORT_TIERS].reverse()) {
    days += Math.floor(left / tier.cents) * tier.days
    left %= tier.cents
  }
  return days
}

/**
 * Los días de un pago ya guardado. Uno que no llega al mínimo solo puede ser de cuando era 3,99: da lo
 * que se prometía entonces.
 */
export const storedDays = (cents: number | null, currency: string | null): number | null =>
  supportDays(cents, currency) === 0 ? SUPPORT_DAYS : supportDays(cents, currency)

/**
 * Hasta cuándo da Premium un apoyo: sus días sobre el que ya tiene (`current`, su fin más tardío) o,
 * si no tiene o ese fin ya pasó, desde que se da: antes no pudo usarlos.
 */
export const supportEnd = (current: Date | null, now: Date, days: number): Date =>
  new Date(Math.max(current?.getTime() ?? 0, now.getTime()) + days * DAY_MS)
