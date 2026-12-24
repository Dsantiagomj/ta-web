import { useCallback, useEffect, useRef, useState } from 'react'

import { call } from '@/components/game/comments/call'

import { useLive } from './news'
import type { MyTrades } from './types'

/** Los cambios de quien mira, con todos sus personajes; `null` mientras llegan. */
export type Mine = (MyTrades & { now: number }) | 'error' | null

/** `version` cambia cuando algo cambió: se piden otra vez sin quitar lo que se ve. */
export function useTrades(version: number): Mine {
  const [mine, setMine] = useState<Mine>(null)
  /** Cuántas veces se preguntó: vale lo último que se pidió. */
  const turns = useRef(0)
  const refresh = useCallback(async () => {
    const turn = ++turns.current
    const { status, data } = await call<MyTrades>('/api/intercambios')
    if (turn !== turns.current) return
    // Sin red, lo que ya se veía sigue ahí.
    setMine((old) =>
      status === 200 && data
        ? { ...data, now: Date.now() }
        : old && old !== 'error'
          ? old
          : 'error',
    )
  }, [])
  // Sincroniza con la red: pide los cambios al abrir y cuando algo cambió.
  useEffect(() => {
    void refresh()
  }, [refresh, version])
  useLive('lists', () => void refresh())
  return mine
}
