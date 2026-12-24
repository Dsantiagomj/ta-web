// Lo que falta por ver de los intercambios de almas con la página abierta (src/components/live/news.ts).
import { createNews } from '@/components/live/news'
import type { Me } from '@/lib/site/me'

type Trades = NonNullable<Extract<Me, { signedIn: true }>['trades']>
/** Lo que dice GET /api/intercambios/novedades, y también /api/me al cargar la página. */
export type News = Pick<Trades, 'unread' | 'turns' | 'latest'>

export const { page, subscribe, markRead, useLive } = createNews<News>()
