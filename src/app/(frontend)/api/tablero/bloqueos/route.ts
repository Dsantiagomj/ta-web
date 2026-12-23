// GET /api/tablero/bloqueos (C1): a quién bloqueó quien pregunta (`src/lib/board/http.ts`).
import { handleBoardMutes } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export function GET(request: Request): Promise<Response> {
  return handleBoardMutes(request)
}
