// POST /api/tablero/[id]/visto (C1): marcar la conversación como leída (`src/lib/board/http.ts`).
import { handleBoardSeen } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleBoardSeen(request, (await params).id)
}
