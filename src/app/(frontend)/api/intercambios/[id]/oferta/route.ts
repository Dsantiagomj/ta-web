// POST /api/intercambios/[id]/oferta (C2): una contraoferta (`src/lib/trades/http.ts`).
import { handleCounterOffer } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Props): Promise<Response> {
  return handleCounterOffer(request, (await params).id)
}
