// PATCH y DELETE /api/comentarios/[id] (D-16): el autor edita (15 minutos) o borra su
// comentario. Todo el trabajo está en `src/lib/comments/http.ts`.
import { handleCommentDelete, handleCommentPatch } from '@/lib/comments/http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export const PATCH = async (request: Request, { params }: Context): Promise<Response> =>
  handleCommentPatch(request, (await params).id)
export const DELETE = async (request: Request, { params }: Context): Promise<Response> =>
  handleCommentDelete(request, (await params).id)
