// GET y POST /api/comentarios (D-16): los comentarios de una guía de misión y publicar uno.
// Todo el trabajo está en `src/lib/comments/http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleCommentsGet, handleCommentsPost } from '@/lib/comments/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleCommentsGet(request)
export const POST = (request: Request): Promise<Response> => handleCommentsPost(request)
