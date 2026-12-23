// GET /api/tablero/destinos?q= (C1): para qué se puede publicar (`src/lib/board/http.ts`).
import { handleBoardTargets } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleBoardTargets(request)
