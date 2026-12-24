import { repaint } from '@/components/live/news'
import { apiFetch } from '@/lib/site/api-fetch'

import { page, type News } from './news'

/**
 * Tras contestar una oferta, lo que queda por contestar: el punto del menú no espera al siguiente aviso,
 * que solo le llega a la otra persona. Si ya se está preguntando en vivo (live.ts), vale esa respuesta.
 */
export async function refreshNews(): Promise<void> {
  if (page.held !== null) return
  const { status, data } = await apiFetch<News>('/api/intercambios/novedades')
  if (status !== 200 || !data || page.held !== null) return
  page.news = data
  page.read = 0
  repaint(page)
}
