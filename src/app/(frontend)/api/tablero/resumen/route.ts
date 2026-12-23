// GET /api/tablero/resumen (C1): cuántos buscan gente en cada paso (`src/lib/board/http.ts`).
import { handleBoardSummary } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleBoardSummary(request)
