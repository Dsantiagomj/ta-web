// El dispositivo de una sesión, en palabras, a partir del user agent: «Safari en iPhone». Es
// una lectura a ojo de las marcas más comunes, no un analizador completo; lo que no reconoce
// queda como «Dispositivo desconocido» antes que inventar.
const BROWSERS: [RegExp, string][] = [
  [/Edg(?:e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
]

const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'Mac'],
  [/CrOS/, 'ChromeOS'],
  [/Linux|X11/, 'Linux'],
]

export function describeDevice(userAgent: string | null | undefined, unknown: string): string {
  if (!userAgent) return unknown
  const browser = BROWSERS.find(([pattern]) => pattern.test(userAgent))?.[1]
  const system = SYSTEMS.find(([pattern]) => pattern.test(userAgent))?.[1]
  if (browser && system) return `${browser} en ${system}`
  if (browser) return browser
  if (system) return `Navegador en ${system}`
  return unknown
}

/** Qué icono lleva la sesión: móvil para teléfonos y tabletas; si no (o sin saberlo), ordenador. */
export function deviceKind(userAgent: string | null | undefined): 'phone' | 'desktop' {
  return userAgent && /iPhone|iPad|Android|Mobile/.test(userAgent) ? 'phone' : 'desktop'
}
