// GET /api/juegos/nombres: los nombres que «Adivina el monstruo» sugiere al escribir. Son los
// mismos para todos y solo cambian con una versión nueva de la web.
import { monsterNames } from '@/lib/games/pool'

export const dynamic = 'force-static'

export function GET(): Response {
  return Response.json(monsterNames(), { headers: { 'Cache-Control': 'public, max-age=3600' } })
}
