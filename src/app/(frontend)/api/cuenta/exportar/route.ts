// POST /api/cuenta/exportar (AUTH-11, SA-03): el archivo JSON con los datos del miembro, con el
// código que le llegó al correo. Todo el trabajo está en `account-http.ts`; la ruta solo lo
// enchufa. Apagada sin MEMBERS_ENABLED=1.
import { handleExportPost } from '@/lib/members/account-http'

export const dynamic = 'force-dynamic'

export const POST = (request: Request): Promise<Response> => handleExportPost(request)
