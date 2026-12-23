// GET /api/intercambios/gente/[profileId] (C2): lo que ofrece una persona
// (`src/lib/trades/http.ts`).
import { handleTradePerson } from '@/lib/trades/http'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ profileId: string }> }

export async function GET(request: Request, { params }: Props): Promise<Response> {
  return handleTradePerson(request, (await params).profileId)
}
