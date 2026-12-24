// POST /api/juegos/reto/respuesta: responder a una ronda del reto (`src/lib/games/http.ts`).
import { handleChallengeAnswer } from '@/lib/games/http'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  return handleChallengeAnswer(request)
}
