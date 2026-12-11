// POST /api/cuenta/borrar (AUTH-11): borra la cuenta del miembro y todo lo suyo. Todo el trabajo
// está en `account-http.ts`; la ruta solo lo enchufa. Apagada sin MEMBERS_ENABLED=1.
import { handleDeletePost } from '@/lib/members/account-http'

export const dynamic = 'force-dynamic'

export const POST = (request: Request): Promise<Response> => handleDeletePost(request)
