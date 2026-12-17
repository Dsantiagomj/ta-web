// Tema y modo (ver DESIGN.md, Themes). Son dos ajustes distintos:
// - el tema (data-theme): Amakna y Arcano son gratis; Bonta, Brâkmar y Ocre son de Premium
//   (decidido 2026-12-17). Se guarda como el modo, pero un tema de Premium solo se pinta con el
//   derecho del miembro (resolveTheme): ver mode-script.ts y theme-entitlement.ts;
// - el modo (data-mode, oscuro o claro) es gratis y vive en una cookie. La cookie también
//   puede decir «system» (S7): entonces data-mode es el del sistema y data-mode-pref="system".

export const THEMES = ['arcano', 'amakna', 'bonta', 'brakmar', 'ocre'] as const
export type Theme = (typeof THEMES)[number]

export const DEFAULT_THEME: Theme = 'amakna'
// Los temas de todos, en el orden del selector de la cabecera.
export const FREE_THEMES = ['amakna', 'arcano'] as const satisfies readonly Theme[]
export type FreeTheme = (typeof FREE_THEMES)[number]
// Los temas de Premium, en su fila del selector, debajo de los gratis.
export const PREMIUM_THEMES = ['bonta', 'brakmar', 'ocre'] as const satisfies readonly Theme[]
export type PremiumTheme = (typeof PREMIUM_THEMES)[number]

export const MODES = ['dark', 'light'] as const
export type Mode = (typeof MODES)[number]

export const DEFAULT_MODE: Mode = 'dark'
/** Lo que el visitante escoge: un modo o «Sistema», que sigue al del sistema operativo. */
export const MODE_PREFERENCES = ['dark', 'light', 'system'] as const
export type ModePreference = (typeof MODE_PREFERENCES)[number]
export const MODE_COOKIE = 'ta-mode'
export const THEME_COOKIE = 'ta-theme'
/**
 * La pista de Premium: «1» mientras la última respuesta de /api/me en este navegador decía
 * premium (theme-entitlement.ts). Solo deja que el script del <head> pinte un tema de Premium
 * antes del primer pintado; /api/me lo comprueba en cada página y la borra si ya no lo es.
 */
export const PREMIUM_HINT_COOKIE = 'ta-premium'
// Un año, para todo el sitio. Las dos cookies llevan los mismos atributos.
export const MODE_COOKIE_ATTRIBUTES = `Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax`

export function isTheme(value: unknown): value is Theme {
  return THEMES.includes(value as Theme)
}

export function isFreeTheme(value: unknown): value is FreeTheme {
  return FREE_THEMES.includes(value as FreeTheme)
}

export function isPremiumTheme(value: unknown): value is PremiumTheme {
  return PREMIUM_THEMES.includes(value as PremiumTheme)
}

export function resolveMode(value: unknown): Mode {
  return MODES.includes(value as Mode) ? (value as Mode) : DEFAULT_MODE
}

export function resolveModePreference(value: unknown): ModePreference {
  return MODE_PREFERENCES.includes(value as ModePreference)
    ? (value as ModePreference)
    : DEFAULT_MODE
}

/**
 * El tema que se pinta. Los temas gratis salen tal cual; uno de Premium solo con el derecho:
 * un valor guardado, de una cookie o del cliente nunca basta por sí solo.
 */
export function resolveTheme(saved: unknown, { premium }: { premium: boolean }): Theme {
  if (!isTheme(saved)) return DEFAULT_THEME
  if (isFreeTheme(saved) || premium) return saved
  return DEFAULT_THEME
}

export function modeCookie(mode: ModePreference) {
  return `${MODE_COOKIE}=${mode}; ${MODE_COOKIE_ATTRIBUTES}`
}

export function themeCookie(theme: Theme) {
  return `${THEME_COOKIE}=${theme}; ${MODE_COOKIE_ATTRIBUTES}`
}
