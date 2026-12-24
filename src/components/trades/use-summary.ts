import { useCallback, useEffect, useRef, useState } from 'react'

import { call } from '@/components/game/comments/call'

import { useLive } from './news'
import type { TradeSummary } from './types'

/** Lo que hay para un personaje: sin pedir todavía, sin intercambios aquí, o lo que contestó. */
export type Summary = TradeSummary | 'none' | 'error' | null

/** Quién ofrece qué y qué queda por contestar, del personaje activo; se pide otra vez con `refresh`. */
export function useSummary(profile: string | undefined): [Summary, refresh: () => void] {
  const [known, setKnown] = useState<{ of: string; summary: Summary } | null>(null)
  /** Cuántas veces se preguntó: vale lo último que se pidió. */
  const turns = useRef(0)

  const refresh = useCallback(async () => {
    if (!profile) return
    const turn = ++turns.current
    const query = new URLSearchParams({ profile })
    const { status, data } = await call<TradeSummary>(`/api/intercambios/resumen?${query}`)
    if (turn !== turns.current) return
    setKnown((old) => {
      if (status === 200 && data) return { of: profile, summary: data }
      // Una sesión que ya no está, o los intercambios apagados.
      if (status === 401 || status === 404) return { of: profile, summary: 'none' }
      return old?.of === profile && old.summary !== null ? old : { of: profile, summary: 'error' }
    })
  }, [profile])

  // Sincroniza con la red: pide lo del personaje activo, y otra vez al cambiarlo.
  useEffect(() => {
    void refresh()
  }, [refresh])
  useLive('lists', () => void refresh())

  return [known && known.of === profile ? known.summary : null, () => void refresh()]
}
