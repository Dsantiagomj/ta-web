// /api/progress/import-offer (UX-01): el diálogo de importar se contestó en este aparato y no se
// vuelve a ofrecer solo en ningún otro. Todo el trabajo está en `progress-http.ts`; la ruta solo
// lo enchufa. Apagada sin MEMBERS_ENABLED=1.
import { handleImportOfferPost } from '@/lib/members/progress-http'

export const dynamic = 'force-dynamic'

export const POST = (request: Request): Promise<Response> => handleImportOfferPost(request)
