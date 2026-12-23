// GET /api/comentarios/miembro (SA-13): los comentarios de una guía como los ve quien ha entrado.
// Aparte del hilo público, que guarda la CDN. Todo el trabajo está en `src/lib/comments/http.ts`.
import { handleMemberCommentsGet } from '@/lib/comments/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleMemberCommentsGet(request)
