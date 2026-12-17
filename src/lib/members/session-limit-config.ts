// El límite de dispositivos de la cuenta gratis, sin base de datos: lo leen la sesión
// (`session-limit.ts`) y las pantallas que lo cuentan (/premium, la suscripción, privacidad).
type Env = Record<string, string | undefined>

/** Mientras no haya cobros, 2; con los cobros, `MEMBERS_FREE_SESSIONS=1`. */
export const DEFAULT_FREE_SESSIONS = 2

/** `MEMBERS_FREE_SESSIONS`, un entero de 1 en adelante; si no, 2. */
export function freeSessionLimit(env: Env): number {
  const raw = env.MEMBERS_FREE_SESSIONS?.trim()
  if (!raw || !/^\d+$/.test(raw) || Number(raw) < 1) return DEFAULT_FREE_SESSIONS
  return Number(raw)
}
