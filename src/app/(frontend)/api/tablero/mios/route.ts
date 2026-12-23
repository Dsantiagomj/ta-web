// GET /api/tablero/mios (C1): tus anuncios y conversaciones (`src/lib/board/http.ts`).
import { handleBoardMine } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleBoardMine(request)
