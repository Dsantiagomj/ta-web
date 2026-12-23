// /api/intercambios/lista (C2): GET, las repetidas de un personaje; PUT, ofrecerlas o no, y
// guardarse alguna. Todo el trabajo está en `src/lib/trades/http.ts`.
import { handleTradeList, handleTradeListChange } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleTradeList(request)
export const PUT = (request: Request): Promise<Response> => handleTradeListChange(request)
