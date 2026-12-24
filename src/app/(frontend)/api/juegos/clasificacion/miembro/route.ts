// GET /api/juegos/clasificacion/miembro: la clasificación con lo de quien ha entrado
// (`src/lib/games/http.ts`).
import { handleMemberLadder } from '@/lib/games/http'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  return handleMemberLadder(request)
}
