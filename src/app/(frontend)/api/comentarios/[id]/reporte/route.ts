// POST /api/comentarios/[id]/reporte (D-16): un miembro reporta el comentario de otro. Todo el
// trabajo está en `src/lib/comments/http.ts`.
import { handleCommentReport } from '@/lib/comments/http'

export const dynamic = 'force-dynamic'

export const POST = async (
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> => handleCommentReport(request, (await params).id)
