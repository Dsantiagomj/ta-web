// El color de la barra del navegador en el móvil (<meta name="theme-color">): el de la barra de
// la cabecera (--t-bar de src/styles/theme.css) en el tema y el modo que pinta el servidor, así
// que la barra del navegador y la de la web son una sola. tests/unit/theme-color.test.ts
// comprueba que siguen siendo los de theme.css.

import type { Mode, Theme } from './theme'

export const BAR_COLORS: Record<`${Theme}-${Mode}`, string> = {
  'amakna-dark': '#14110e',
  'amakna-light': '#f5f0e6',
  'arcano-dark': '#110f1b',
  'arcano-light': '#f3f1fa',
  'bonta-dark': '#0e1320',
  'bonta-light': '#f2f5fb',
  'brakmar-dark': '#150d0c',
  'brakmar-light': '#f8f1ee',
  'ocre-dark': '#14100a',
  'ocre-light': '#f8f1e2',
}

/** El color de la barra y el esquema de color del tema y el modo de la página. */
export function themeViewport(theme: Theme, mode: Mode) {
  return { themeColor: BAR_COLORS[`${theme}-${mode}`], colorScheme: mode }
}
