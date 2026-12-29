// GET /api/almanax/anio: los días del buscador de bonus, solo para Premium. El trabajo está en
// src/lib/almanax/year-http.ts.
import { handleAlmanaxYear } from '@/lib/almanax/year-http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleAlmanaxYear(request)
