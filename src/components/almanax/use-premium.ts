import { useEffect, useState } from 'react'

import { getMe, subscribe } from '@/lib/site/me'

/**
 * Si quien mira tiene Premium, para el botón «Encima del juego» de la lista: lo demás del Almanax
 * es de todos. Sin respuesta de /api/me vale la pista de `html[data-premium]`.
 */
export function usePremium(): boolean {
  const [premium, setPremium] = useState(false)
  // Pregunta por la cuenta (/api/me) y escucha sus cambios.
  useEffect(() => {
    let live = true
    const ask = async () => {
      const me = await getMe()
      if (!live) return
      setPremium(
        me ? me.signedIn && me.premium : document.documentElement.hasAttribute('data-premium'),
      )
    }
    void ask()
    const stop = subscribe(() => void ask())
    return () => {
      live = false
      stop()
    }
  }, [])
  return premium
}
