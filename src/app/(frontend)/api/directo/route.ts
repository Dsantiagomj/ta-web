// GET /api/directo: si Torre está en directo, para el pie (src/components/site/FooterLive.tsx).
// Lee la misma caché de un minuto que la portada (loadLiveState), así el pie y la portada nunca
// discrepan y el worker de Twitch no recibe más peticiones. Nunca falla: un worker caído o
// lento es «sin directo» (src/lib/site/live.ts).
import { liveResponse } from '@/lib/site/live'

import { loadLiveState } from '../../site-data'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  return liveResponse(await loadLiveState())
}
