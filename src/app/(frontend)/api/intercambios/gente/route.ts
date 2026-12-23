// GET /api/intercambios/gente (C2): gente con la que cambiar almas (`src/lib/trades/http.ts`).
import { handleTradePeople } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleTradePeople(request)
