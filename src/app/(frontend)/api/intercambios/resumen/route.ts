// GET /api/intercambios/resumen (C2): quién ofrece cada alma y con cuánta gente se encaja
// (`src/lib/trades/http.ts`).
import { handleTradeSummary } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleTradeSummary(request)
