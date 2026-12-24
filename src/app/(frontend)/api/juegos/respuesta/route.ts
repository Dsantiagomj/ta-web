// POST /api/juegos/respuesta: responder a una ronda de «Juegos» (`src/lib/games/http.ts`).
import { handleGameAnswer } from '@/lib/games/http'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  return handleGameAnswer(request)
}
