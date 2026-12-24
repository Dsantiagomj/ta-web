import { useSyncExternalStore } from 'react'

import { page, subscribe, type News } from './news'

/** Lo último que se sabe: lo de /api/me hasta que llega algo en vivo o se escribe. */
export const useTradeNews = (atLoad: News | undefined): News | undefined =>
  useSyncExternalStore(
    subscribe,
    () => page.news,
    () => undefined,
  ) ?? atLoad

/** Si hay algo que mirar: algo sin leer, o una oferta que espera respuesta aunque ya se leyera. */
export const useDue = (atLoad: News | undefined): boolean =>
  useSyncExternalStore(
    subscribe,
    () => {
      const news = page.news ?? atLoad
      return news !== undefined && (news.unread > page.read || news.turns > 0)
    },
    () => false,
  )
