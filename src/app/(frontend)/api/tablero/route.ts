// GET /api/tablero (C1): los anuncios abiertos. Todo el trabajo está en `src/lib/board/http.ts`.
import { handleBoardList } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleBoardList(request)
