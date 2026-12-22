// POST /api/cuenta/codigo (SA-03): manda al correo de la cuenta el código que piden exportar y
// borrar. Todo el trabajo está en `account-http.ts`; la ruta solo lo enchufa. Apagada sin
// MEMBERS_ENABLED=1.
import { handleCodePost } from '@/lib/members/account-http'

export const dynamic = 'force-dynamic'

export const POST = (request: Request): Promise<Response> => handleCodePost(request)
