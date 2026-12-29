// Los días del Almanax que guarda el refresco semanal (src/lib/dofusdb/refresh-almanax.ts), como un
// visitante y con lo que Torre corrigió del objeto.
import { unstable_cache } from 'next/cache'
import type { Payload } from 'payload'

import { corrected, hiddenByTorre } from '@/lib/game-data/correction'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { sitePayload } from '@/lib/site/cached-read'
import { VISITOR } from '@/lib/site/read-access'
import { keyedRead, sharedRead } from '@/lib/site/shared-read'
import type { ImageAsset } from '@/components/ui/types'
import type { AlmanaxDay as AlmanaxDoc, Media } from '@/payload-types'

import { bonusGroup } from './bonus-groups'
import { ALMANAX_TAG } from './cache'
import { currentMonthEnd, shiftMonth } from './calendar'
import { almanaxDay, monthOf, secondsToNextDay, shiftDay } from './day'
import type { AlmanaxData, AlmanaxDay } from './types'

/** Los días de más que lleva la página: una copia de ayer sigue llegando al final del calendario. */
const SPARE_DAYS = 7
/** Lo que dura una lectura, en segundos: el refresco semanal corre fuera del servidor y no puede avisar. */
const HOUR = 3600

/** El icono, sin el original: solo lo usa el visor y pesa en la página. */
function iconOf(image: unknown): ImageAsset | null {
  const asset = mediaImageAsset(image as Media | null)
  if (!asset) return null
  const { original: _original, ...icon } = asset
  return icon
}

/** Un día sin su objeto (borrado a mano, u oculto) no sale: no habría ofrenda que enseñar. */
function dayView({ date, bonusType, bonus, item, quantity, kamas }: AlmanaxDoc): AlmanaxDay | null {
  if (!item || typeof item !== 'object' || hiddenByTorre(item)) return null
  const { name, image } = corrected(item)
  return {
    date,
    type: bonusType,
    group: bonusGroup(bonusType, bonus),
    bonus,
    item: name,
    icon: iconOf(image),
    quantity,
    kamas,
  }
}

/** Los días de `from` a `to`, los dos incluidos. */
export async function readAlmanaxDays(
  payload: Payload,
  from: string,
  to: string,
): Promise<AlmanaxDay[]> {
  const { docs } = await payload.find({
    collection: 'almanax-days',
    where: {
      and: [{ date: { greater_than_equal: from } }, { date: { less_than_equal: to } }],
    },
    sort: 'date',
    depth: 2,
    pagination: false,
    populate: { items: { name: true, image: true, correction: true } },
    ...VISITOR,
  })
  return docs.map(dayView).filter((day) => day !== null)
}

/** Lo de la página: de hoy al final del calendario de este mes, y hasta qué día se sabe. */
export async function readAlmanax(payload: Payload, today: string): Promise<AlmanaxData> {
  const [days, last] = await Promise.all([
    readAlmanaxDays(payload, today, shiftDay(currentMonthEnd(today), SPARE_DAYS)),
    payload.find({
      collection: 'almanax-days',
      sort: '-date',
      limit: 1,
      depth: 0,
      pagination: false,
      select: { date: true },
      ...VISITOR,
    }),
  ])
  return { today, days, last: last.docs[0]?.date ?? null }
}

const cached = <T>(key: string[], revalidate: number, read: (payload: Payload) => Promise<T>) =>
  unstable_cache(
    keyedRead(() => sharedRead(key.join(':'), async () => read(await sitePayload()))),
    key,
    { tags: [ALMANAX_TAG], revalidate },
  )()

/**
 * El Almanax de hoy, guardado como mucho hasta que cambia el día en París: la página que lo lee
 * caduca a la vez.
 */
export function loadAlmanax(now: number = Date.now()): Promise<AlmanaxData> {
  const today = almanaxDay(now)
  return cached(['almanax', today], Math.min(HOUR, secondsToNextDay(now)), (payload) =>
    readAlmanax(payload, today),
  )
}

/** De hoy al último día que se sabe, para el buscador de bonus. */
export function loadAlmanaxYear(now: number = Date.now()): Promise<AlmanaxDay[]> {
  const today = almanaxDay(now)
  return cached(['almanax-year', today], Math.min(HOUR, secondsToNextDay(now)), (payload) =>
    readAlmanaxDays(payload, today, shiftDay(today, 366)),
  )
}

/** Los meses que se pueden pedir: el que acaba de terminar y el año que trae el juego. */
export function knownMonth(month: string, now: number = Date.now()): boolean {
  const current = monthOf(almanaxDay(now))
  return month >= shiftMonth(current, -1) && month <= shiftMonth(current, 12)
}

/** Los días de un mes, para el calendario. */
export const loadAlmanaxMonth = (month: string): Promise<AlmanaxDay[]> =>
  cached(['almanax-month', month], HOUR, (payload) =>
    readAlmanaxDays(payload, `${month}-01`, `${month}-31`),
  )
