// /api/progress (PROG-4): el progreso del miembro en el servidor. Las páginas se guardan una
// vez para todos (ISR); esto solo lo piden islas del cliente, con `fetch` y sin caché. Todo el
// trabajo está en `progress-http.ts`; la ruta solo lo enchufa. Apagada sin MEMBERS_ENABLED=1.
import { handleProgressGet, handleProgressPost } from '@/lib/members/progress-http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleProgressGet(request)
export const POST = (request: Request): Promise<Response> => handleProgressPost(request)
