// GET /api/guardadas (PREM-14): las guías que el miembro guardó para leerlas sin conexión. Todo
// el trabajo está en `src/lib/saved-guides/http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleSavedGuidesGet } from '@/lib/saved-guides/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleSavedGuidesGet(request)
