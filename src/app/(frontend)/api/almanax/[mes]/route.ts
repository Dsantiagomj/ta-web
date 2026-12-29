// GET /api/almanax/<mes>: los días de un mes para el calendario de /almanax
// (src/lib/almanax/http.ts).
import { handleAlmanaxMonth } from '@/lib/almanax/http'

export const dynamic = 'force-dynamic'

export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ mes: string }> },
): Promise<Response> => handleAlmanaxMonth((await params).mes)
