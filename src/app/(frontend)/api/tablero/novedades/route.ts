// GET /api/tablero/novedades (C1): cuánto falta por leer y lo último (`src/lib/board/http.ts`).
import { handleBoardNews } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleBoardNews(request)
