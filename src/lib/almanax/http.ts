// Los días del Almanax, iguales para todos: GET /api/almanax/<mes>, los de un mes, y
// GET /api/almanax/anio, los que se saben de hoy en adelante, para el buscador de bonus.
import { reply } from '@/lib/http/reply'

import { isMonth } from './day'
import { knownMonth, loadAlmanaxMonth, loadAlmanaxYear } from './queries'
import type { AlmanaxDay } from './types'

export interface AlmanaxHttpDeps {
  now?: () => number
  read?: (month: string) => Promise<AlmanaxDay[]>
}

/** Una hora en la CDN y unos minutos en el navegador: solo cambia con el refresco semanal. */
const PUBLIC_DAYS = { 'Cache-Control': 'public, max-age=300, s-maxage=3600' }

/** Un mes que no existe o fuera del año que se sabe es 404, sin mirar la base. */
export async function handleAlmanaxMonth(
  month: string,
  { now = Date.now, read = loadAlmanaxMonth }: AlmanaxHttpDeps = {},
): Promise<Response> {
  if (!isMonth(month) || !knownMonth(month, now())) return reply(404)
  return reply(200, { days: await read(month) }, PUBLIC_DAYS)
}

/** La copia guardada puede traer el día que acaba de pasar: el buscador lo quita. */
export async function handleAlmanaxYear(
  read: () => Promise<AlmanaxDay[]> = loadAlmanaxYear,
): Promise<Response> {
  return reply(200, { days: await read() }, PUBLIC_DAYS)
}
