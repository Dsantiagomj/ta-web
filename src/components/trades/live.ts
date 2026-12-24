// Los intercambios de almas al día sin recargar (src/components/live/live.ts), con `trades.live` de
// /api/me. Van por la misma conexión que el tablero.
import { startLive } from '@/components/live/live'
import { belowStrings } from '@/components/live/strings'
import { TRADES_TOPIC } from '@/lib/trades/limits'

import { page, type News } from './news'

export const startTradesLive = (atLoad: News): (() => void) =>
  startLive(
    {
      topic: TRADES_TOPIC,
      url: '/api/intercambios/novedades',
      page,
      below: belowStrings.trades,
      mark: ({ latest, turns }) => `${latest?.id} ${turns}`,
    },
    atLoad,
  )
