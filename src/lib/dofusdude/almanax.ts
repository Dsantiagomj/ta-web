// El Almanax de una versión de dofusdude: MAPPED_ALMANAX.json, que junta de las tablas del juego
// el bonus, la ofrenda y los kamas de cada día con las fechas en que cae, un año por delante. No
// es una tabla del juego (./game-rows.ts): es una lista con los textos ya puestos.

/** Lo de un día del Almanax. El día empieza a medianoche en París. */
export interface AlmanaxDayData {
  /** `2027-01-08`. */
  date: string
  itemDofusId: number
  quantity: number
  /** Los kamas que da la ofrenda. */
  kamas: number
  /** El nombre del bonus: «Puntos de experiencia». */
  bonusType: string
  /** Qué da ese día. */
  bonus: string
}

interface AlmanaxRow {
  days?: string[] | null
  offering?: { itemId?: number; quantity?: number }
  bonus?: { es?: string }
  bonusType?: { es?: string }
  rewardKamas?: number
}

const DATE = /^\d{4}-\d\d-\d\d$/
// «{{monsterRace,46::tofus}}» es un enlace del juego: se lee «tofus».
const GAME_LINK = /\{\{[^{}]*?::([^{}]*)\}\}/g

const plain = (text: string | undefined) =>
  text
    ?.replace(GAME_LINK, '$1')
    .replace(/<[^>]+>/g, '')
    // Una errata del propio juego.
    .replaceAll('arrozque', 'arroz que')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Los días del Almanax, por fecha. Lanza si no hay ninguno o si a uno le falta algo: guardar
 * datos a medias borraría los buenos.
 */
export function almanaxDays(file: Uint8Array): AlmanaxDayData[] {
  const rows: AlmanaxRow[] = JSON.parse(new TextDecoder().decode(file))
  if (!Array.isArray(rows))
    throw new Error('MAPPED_ALMANAX.json no es una lista: el formato cambió')

  const days = new Map<string, AlmanaxDayData>()
  for (const { days: dates, offering, bonus, bonusType, rewardKamas } of rows) {
    // Los días que este año no caen vienen sin fechas.
    for (const date of dates ?? []) {
      const day = {
        date,
        itemDofusId: offering?.itemId,
        quantity: offering?.quantity,
        kamas: rewardKamas,
        bonusType: plain(bonusType?.es),
        bonus: plain(bonus?.es),
      }
      const missing = Object.entries(day).flatMap(([key, value]) =>
        value === undefined || value === '' ? [key] : [],
      )
      if (!DATE.test(date)) missing.push('date')
      if (missing.length > 0) {
        throw new Error(
          `MAPPED_ALMANAX.json trae un día sin ${missing.join(', ')} (${date}): el formato cambió`,
        )
      }
      days.set(date, day as AlmanaxDayData)
    }
  }
  if (days.size === 0) throw new Error('MAPPED_ALMANAX.json no trae ningún día')
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
}
