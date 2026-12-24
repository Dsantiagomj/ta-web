// POST /api/intercambios/[id]/reporte (C2): reportar a la otra persona o algo que escribió
// (`src/lib/trades/http.ts`).
import { handleTradeReport } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Props): Promise<Response> {
  return handleTradeReport(request, (await params).id)
}
