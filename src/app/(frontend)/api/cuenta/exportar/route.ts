// GET /api/cuenta/exportar (AUTH-11): el archivo JSON con los datos del miembro. Todo el trabajo
// está en `account-http.ts`; la ruta solo lo enchufa. Apagada sin MEMBERS_ENABLED=1.
import { handleExportGet } from '@/lib/members/account-http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleExportGet(request)
