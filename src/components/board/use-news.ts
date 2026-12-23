import { useSyncExternalStore } from 'react'

import { page, subscribe, type News } from './news'

/** Lo último sin ver del tablero, para el aviso: lo que dijo /api/me hasta que llega algo en vivo. */
export const useNews = (atLoad: News | undefined): News | undefined =>
  useSyncExternalStore(
    subscribe,
    () => page.news,
    () => undefined,
  ) ?? atLoad
