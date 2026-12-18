// GET /api/planificador (PREM-10): los datos del planificador de Dofus, solo para Premium. La
// página los pide con `fetch`. Todo el trabajo está en `src/lib/planner/http.ts`; la ruta
// solo lo enchufa. Apagada sin MEMBERS_ENABLED=1.
import { handlePlannerGet } from '@/lib/planner/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handlePlannerGet(request)
