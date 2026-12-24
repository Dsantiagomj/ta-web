// El tablero al día sin recargar (src/components/live/live.ts), con `board.live` de /api/me.
import { startLive } from '@/components/live/live'
import { BOARD_TOPIC } from '@/lib/board/limits'

import { page, type News } from './news'
import { replyNoticeStrings as s } from './notice-strings'

export const startBoardLive = (atLoad: News): (() => void) =>
  startLive(
    {
      topic: BOARD_TOPIC,
      url: '/api/tablero/novedades',
      page,
      below: s.below,
      mark: ({ latest, added }) => `${latest?.id} ${added?.id}`,
    },
    atLoad,
  )
