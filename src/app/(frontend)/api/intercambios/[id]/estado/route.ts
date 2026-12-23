// POST /api/intercambios/[id]/estado (C2): aceptar, rechazar, retirar o cancelar
// (`src/lib/trades/http.ts`).
import { handleTradeState } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Props): Promise<Response> {
  return handleTradeState(request, (await params).id)
}
