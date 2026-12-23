// GET /api/en-vivo: los avisos de que algo cambió, mientras la pestaña está a la vista
// (`src/lib/live/http.ts`).
import { handleLive } from '@/lib/live/http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleLive(request)
