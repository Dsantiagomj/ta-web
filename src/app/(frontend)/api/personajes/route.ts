// POST /api/personajes (PROG-9): crea el personaje del miembro si no llegó al límite (hoy, 1).
// Todo el trabajo está en `profiles-http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleProfilePost } from '@/lib/members/profiles-http'

export const dynamic = 'force-dynamic'

export const POST = (request: Request): Promise<Response> => handleProfilePost(request)
