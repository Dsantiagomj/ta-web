// GET /api/intercambios/novedades (C2): cuánto falta por ver y lo último (`src/lib/trades/http.ts`).
import { handleTradeNews } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleTradeNews(request)
