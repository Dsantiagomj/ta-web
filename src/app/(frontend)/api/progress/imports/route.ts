// /api/progress/imports (UX-02): empezar una importación de progreso y ver las de los últimos 30
// días. Todo el trabajo está en `progress-http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleImportsGet, handleImportsPost } from '@/lib/members/progress-http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleImportsGet(request)
export const POST = (request: Request): Promise<Response> => handleImportsPost(request)
