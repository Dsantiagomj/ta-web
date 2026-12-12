import type { Mode, Theme } from '@/lib/theme/theme'

// Los textos del desplegable «Apariencia» de la cabecera: el tema y el modo en un solo sitio.

export const themePickerStrings = {
  /** El nombre del desplegable y del botón (el engranaje). */
  title: 'Apariencia',
  mode: 'Modo',
  menu: 'Tema',
}

// El nombre de cada tema, en el nombre del botón y de la muestra para el lector de pantalla.
export const themeNames: Record<Theme, string> = {
  amakna: 'Amakna',
  arcano: 'Torrente Arcano',
  bonta: 'Bonta',
  brakmar: 'Brâkmar',
  ocre: 'Ocre',
}

// El nombre que se ve bajo cada muestra: cabe en una fila de cinco, así que el Arcano va corto.
export const themeShortNames: Record<Theme, string> = {
  ...themeNames,
  arcano: 'Arcano',
}

const modeWords: Record<Mode, string> = { dark: 'oscuro', light: 'claro' }

/** «Apariencia: Amakna, modo oscuro»: lo que lee el botón del engranaje. */
export function themePickerLabel(theme: Theme, mode: Mode) {
  return `${themePickerStrings.title}: ${themeNames[theme]}, modo ${modeWords[mode]}`
}

/** «Oscuro · Dofus Ébano»: el modo y el huevo que lo representa, bajo «Modo». */
export function modeName(mode: Mode, egg: string) {
  const word = modeWords[mode]
  return `${word[0].toUpperCase()}${word.slice(1)} · ${egg}`
}
