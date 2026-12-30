// Lo que se ve de una cadena larga: la de las misiones de un logro al final de una guía (./chain.ts) y
// la de los logros de un metalogro al final de un logro (./page.ts). Código puro.

/** Las que caben en una línea en el escritorio, y las que se leen de un vistazo en el móvil. */
const VISIBLE = 5

/** Las filas que se ven: la anterior, la de esta página y las tres que siguen, si las hay. */
export function chainWindow<T>(rows: T[], index: number): { rows: T[]; index: number } {
  const from = Math.max(0, Math.min(index - 1, rows.length - VISIBLE))
  return { rows: rows.slice(from, from + VISIBLE), index: index - from }
}
