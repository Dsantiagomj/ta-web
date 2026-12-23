// GET /api/tablero/[id] (C1): un anuncio y, para su gente, la conversación (`src/lib/board/http.ts`).
import { handleBoardPost } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleBoardPost(request, (await params).id)
}
