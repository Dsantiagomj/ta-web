// POST /api/tablero/[id]/reporte (C1): reportar un anuncio o un mensaje (`src/lib/board/http.ts`).
import { handleBoardReport } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleBoardReport(request, (await params).id)
}
