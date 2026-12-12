type Env = Record<string, string | undefined>

/**
 * Los tres modos de las cuentas de miembros (OPS-3):
 * - `off`: sin `MEMBERS_ENABLED=1` (vacío o cualquier otro valor). /api/auth/*, /api/me y
 *   /api/progress responden 404 y la cabecera no sabe que existen: el código llega a
 *   producción sin que nadie pueda registrarse.
 * - `beta`: `MEMBERS_ENABLED=1` y `MEMBERS_BETA=1`, o `MEMBERS_BETA_EMAILS` con algo escrito.
 *   Solo entran, se registran y reciben correos los de la lista: los del entorno más los que
 *   el panel apunta en «Testers de la beta» (beta-testers.ts). La cabecera no enseña ninguna
 *   entrada a quien no tiene sesión.
 * - `on`: `MEMBERS_ENABLED=1`, sin `MEMBERS_BETA=1` y la lista del entorno vacía. Abierto a
 *   todos.
 */
export type MembersMode = 'off' | 'beta' | 'on'

export function membersMode(env: Env): MembersMode {
  if (env.MEMBERS_ENABLED?.trim() !== '1') return 'off'
  if (env.MEMBERS_BETA?.trim() === '1') return 'beta'
  // Una lista con solo comas o espacios cuenta como escrita: es beta sin nadie dentro, nunca
  // una puerta abierta por un error de teclado.
  return env.MEMBERS_BETA_EMAILS?.trim() ? 'beta' : 'on'
}

/** Las cuentas responden (beta o abiertas). Apagadas, /api/auth/* es 404. */
export function membersEnabled(env: Env): boolean {
  return membersMode(env) !== 'off'
}

export function normalize(email: string): string {
  return email.trim().toLowerCase()
}

/** La lista de la beta: correos separados por comas, sin espacios, en minúsculas y sin repetir. */
export function betaEmails(env: Env): string[] {
  const list = (env.MEMBERS_BETA_EMAILS ?? '').split(',').map(normalize).filter(Boolean)
  return [...new Set(list)]
}

/**
 * Si este correo puede tener cuenta ahora. Solo el modo beta filtra: apagado no hay cuentas
 * que filtrar (las rutas responden 404) y abierto pasa todo el mundo. `panel` es la lista que
 * el panel apunta («Testers de la beta»), ya leída y normalizada (beta-testers.ts).
 */
export function betaAllows(env: Env, email: string, panel: readonly string[] = []): boolean {
  if (membersMode(env) !== 'beta') return true
  const wanted = normalize(email)
  if (!wanted) return false
  return betaEmails(env).includes(wanted) || panel.includes(wanted)
}
