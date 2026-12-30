// Los tramos de nivel de /metalogros: se filtra por el nivel en que empieza cada logro. Código puro
// y sin imports: va en el JavaScript de la página.

export type Levels = readonly [min: number, max: number]

/** «» son todos. */
export const LEVEL_BANDS = ['', '1-50', '51-100', '101-150', '151-199', '200-200'] as const
export type LevelBand = (typeof LEVEL_BANDS)[number]

/** Si un logro empieza en ese tramo; el que no dice su nivel solo sale con todos. */
export function startsIn(levels: Levels | undefined, band: string): boolean {
  if (!band) return true
  const [from, to] = band.split('-').map(Number)
  return !!levels && levels[0] >= from! && levels[0] <= to!
}

/** Los tramos en los que empieza alguno de estos logros. */
export const openBands = (achievements: readonly (Levels | undefined)[]) =>
  LEVEL_BANDS.filter((band) => band && achievements.some((levels) => startsIn(levels, band)))
