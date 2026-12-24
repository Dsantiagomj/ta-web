// Las novedades del tablero con la página abierta (src/components/live/news.ts).
import { createNews } from '@/components/live/news'
import type { Me } from '@/lib/site/me'

type Board = NonNullable<Extract<Me, { signedIn: true }>['board']>
/** Lo que dice GET /api/tablero/novedades, y también /api/me al cargar la página. */
export type News = Pick<Board, 'unread' | 'latest' | 'added'>

export const { page, subscribe, markRead, useUnread, useLive } = createNews<News>()
