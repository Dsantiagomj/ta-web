// GET /api/almanax/<mes>: los días de un mes del Almanax, iguales para todos.
import { reply } from '@/lib/http/reply'

import { isMonth } from './day'
import { knownMonth, loadAlmanaxMonth } from './queries'
import type { AlmanaxDay } from './types'

export interface AlmanaxHttpDeps {
  now?: () => number
  read?: (month: string) => Promise<AlmanaxDay[]>
}

/** Una hora en la CDN y unos minutos en el navegador: solo cambia con el refresco semanal. */
const PUBLIC_MONTH = 'public, max-age=300, s-maxage=3600'

/** Un mes que no existe o fuera del año que se sabe es 404, sin mirar la base. */
export async function handleAlmanaxMonth(
  month: string,
  { now = Date.now, read = loadAlmanaxMonth }: AlmanaxHttpDeps = {},
): Promise<Response> {
  if (!isMonth(month) || !knownMonth(month, now())) return reply(404)
  return reply(200, { days: await read(month) }, { 'Cache-Control': PUBLIC_MONTH })
}
