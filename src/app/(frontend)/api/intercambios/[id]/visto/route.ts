// POST /api/intercambios/[id]/visto (C2): marcar la conversación como leída
// (`src/lib/trades/http.ts`).
import { handleTradeSeen } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Props): Promise<Response> {
  return handleTradeSeen(request, (await params).id)
}
