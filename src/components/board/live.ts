// El tablero al día sin recargar (src/components/live/live.ts), con `board.live` de /api/me.
import { startLive } from '@/components/live/live'
import { belowStrings } from '@/components/live/strings'
import { BOARD_TOPIC } from '@/lib/board/limits'

import { page, type News } from './news'

export const startBoardLive = (atLoad: News): (() => void) =>
  startLive(
    {
      topic: BOARD_TOPIC,
      url: '/api/tablero/novedades',
      page,
      below: belowStrings.board,
      mark: ({ latest, added }) => `${latest?.id} ${added?.id}`,
    },
    atLoad,
  )
