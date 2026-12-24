// POST /api/juegos/partida: empezar una partida de «Juegos» (`src/lib/games/http.ts`).
import { handleGameStart } from '@/lib/games/http'

export const dynamic = 'force-dynamic'

export async function POST(request: Request): Promise<Response> {
  return handleGameStart(request)
}
