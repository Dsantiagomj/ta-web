// PUT y DELETE /api/tablero/bloqueos/[personId] (C1): bloquear o desbloquear a la persona de ese
// personaje (`src/lib/board/http.ts`).
import { handleBoardMute, handleBoardUnmute } from '@/lib/board/http'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ personId: string }> }

export async function PUT(request: Request, { params }: Props): Promise<Response> {
  return handleBoardMute(request, (await params).personId)
}

export async function DELETE(request: Request, { params }: Props): Promise<Response> {
  return handleBoardUnmute(request, (await params).personId)
}
