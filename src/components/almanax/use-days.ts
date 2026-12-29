import { useCallback, useMemo, useRef, useState } from 'react'

import type { AlmanaxData, AlmanaxDay } from '@/lib/almanax/types'

export type MonthState = 'loading' | 'failed' | 'ready'

export interface AlmanaxDays {
  get: (date: string) => AlmanaxDay | undefined
  /** Cómo va la petición de un mes; `undefined` si no se ha pedido. */
  stateOf: (month: string) => MonthState | undefined
  /** Pide un mes, si no está ya. */
  load: (month: string) => void
}

/** Los días que trae la página y los de los meses que se van pidiendo. */
export function useDays({ days }: AlmanaxData): AlmanaxDays {
  const [months, setMonths] = useState<Record<string, AlmanaxDay[] | 'loading' | 'failed'>>({})
  const asked = useRef(new Set<string>())

  const byDate = useMemo(() => {
    const loaded = Object.values(months).flatMap((month) => (Array.isArray(month) ? month : []))
    return new Map([...loaded, ...days].map((day) => [day.date, day]))
  }, [days, months])

  const load = useCallback(async (month: string) => {
    if (asked.current.has(month)) return
    asked.current.add(month)
    const put = (value: AlmanaxDay[] | 'loading' | 'failed') =>
      setMonths((all) => ({ ...all, [month]: value }))
    put('loading')
    // Con su archivo: solo hace falta al pedir un mes. Si no llega, falla como el mes.
    const days = await import('./load-month').then(
      ({ loadMonth }) => loadMonth(month),
      () => null,
    )
    if (days) return put(days)
    asked.current.delete(month)
    put('failed')
  }, [])

  return {
    get: (date) => byDate.get(date),
    stateOf: (month) => {
      const value = months[month]
      return Array.isArray(value) ? 'ready' : value
    },
    load,
  }
}
