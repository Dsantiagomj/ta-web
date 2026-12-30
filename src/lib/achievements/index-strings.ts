// Los textos que necesita la isla del índice de metalogros, sin dependencias: van en el
// JavaScript de la página, así que este módulo no importa nada más (metalogrosStrings los
// reúne con los demás).

export const indexIslandStrings = {
  preparing: 'En preparación',
  resultsCount: (count: number) => (count === 1 ? '1 resultado' : `${count} resultados`),
  noResults: (query: string) =>
    `Nada se llama «${query}». Prueba con el nombre tal como sale en el juego.`,
  /** Los grupos de los resultados. */
  groups: { zone: 'Zonas', achievement: 'Logros', quest: 'Misiones' },
  /** Una zona con un nivel elegido: «3 logros · Nivel 51 a 100». */
  inBand: (count: number, band: string) =>
    `${count === 1 ? '1 logro' : `${count} logros`} · Nivel ${band}`,
  /** Un tramo, dicho: «51 a 100», «200». */
  band: (from: string, to: string) => (from === to ? from : `${from} a ${to}`),
  /** Un logro que sale por una de sus misiones. */
  byQuest: (quest: string) => `Misión: ${quest}`,
  noneHere: (band: string) =>
    band ? `Nada con ese nombre en nivel ${band}.` : 'Nada con ese nombre.',
} as const
