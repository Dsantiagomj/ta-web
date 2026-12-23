// GET /api/intercambios/[id] (C2): uno, para sus dos personas (`src/lib/trades/http.ts`).
import { handleTrade } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export async function GET(request: Request, { params }: Props): Promise<Response> {
  return handleTrade(request, (await params).id)
}
