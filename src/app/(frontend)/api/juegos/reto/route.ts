// POST /api/juegos/reto: la ronda que toca en el reto del día (`src/lib/games/http.ts`).
import { handleChallenge } from '@/lib/games/http'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  return handleChallenge(request)
}
