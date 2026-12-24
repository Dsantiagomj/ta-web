// GET /api/juegos/clasificacion: la clasificación del mes de «Juegos» (`src/lib/games/http.ts`).
import { handleLadder } from '@/lib/games/http'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  return handleLadder(request)
}
