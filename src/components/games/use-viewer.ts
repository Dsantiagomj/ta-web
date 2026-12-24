import { useEffect, useState } from 'react'

import { getMe, subscribe } from '@/lib/site/me'

/** Quién juega: sin cuenta, con ella o con Premium. */
export type GameViewer = 'out' | 'free' | 'premium'

export function useViewer(): GameViewer {
  const [viewer, setViewer] = useState<GameViewer>('out')
  // La sesión, que solo sabe /api/me: la página es la misma para todos.
  useEffect(() => {
    const read = () =>
      void getMe().then((me) => {
        if (me) setViewer(!me.signedIn ? 'out' : me.premium ? 'premium' : 'free')
      })
    read()
    return subscribe(read)
  }, [])
  return viewer
}
