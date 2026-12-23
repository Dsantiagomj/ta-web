// POST /api/intercambios/[id]/mensajes (C2): escribir en la conversación (`src/lib/trades/http.ts`).
import { handleTradeMessage } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Props): Promise<Response> {
  return handleTradeMessage(request, (await params).id)
}
