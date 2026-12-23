// /api/tablero (C1): GET, los anuncios abiertos; POST, publicar uno. Todo el trabajo está en
// `src/lib/board/http.ts`.
import { handleBoardList, handleBoardPublish } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleBoardList(request)
export const POST = (request: Request): Promise<Response> => handleBoardPublish(request)
