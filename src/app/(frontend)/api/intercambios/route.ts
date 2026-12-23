// GET y POST /api/intercambios (C2): los propios, y ofrecer un cambio (`src/lib/trades/http.ts`).
import { handleMyTrades, handleOffer } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  return handleMyTrades(request)
}

export async function POST(request: Request): Promise<Response> {
  return handleOffer(request)
}
