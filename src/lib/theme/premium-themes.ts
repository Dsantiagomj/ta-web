import type { Theme } from './theme'

// Los temas de Premium y su pista (ENT-4). Van aparte de theme.ts porque la cabecera de cada
// guía carga theme.ts y no los necesita: solo los usan el servidor y los trozos que llegan con
// import() (el desplegable, picker-ui.ts), así no pesan en el JS de la guía.

// Los temas de Premium, en su fila del selector, debajo de los gratis.
export const PREMIUM_THEMES = ['bonta', 'brakmar', 'ocre'] as const satisfies readonly Theme[]
export type PremiumTheme = (typeof PREMIUM_THEMES)[number]

/**
 * La pista de Premium: «1» mientras la última respuesta de /api/me en este navegador decía
 * premium (applyPremium, en picker-ui.ts). Solo deja que el script del <head> pinte un tema de Premium
 * antes del primer pintado; /api/me lo comprueba en cada página y la borra si ya no lo es.
 */
export const PREMIUM_HINT_COOKIE = 'ta-premium'

export function isPremiumTheme(value: unknown): value is PremiumTheme {
  return PREMIUM_THEMES.includes(value as PremiumTheme)
}
