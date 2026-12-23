// POST /api/tablero/[id]/mensajes (C1): responder o seguir la conversación (`src/lib/board/http.ts`).
import { handleBoardMessage } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  return handleBoardMessage(request, (await params).id)
}
