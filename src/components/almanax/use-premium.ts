import { useCallback, useEffect, useState } from 'react'

import { getMe, subscribe } from '@/lib/site/me'

/**
 * Si quien mira tiene Premium; `null` hasta saberlo. Sin respuesta de /api/me vale la pista de
 * `html[data-premium]`: los días los da el servidor, que lo comprueba.
 */
export function usePremium(): [premium: boolean | null, refused: () => void] {
  const [premium, setPremium] = useState<boolean | null>(null)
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
  return [premium, useCallback(() => setPremium(false), [])]
}
