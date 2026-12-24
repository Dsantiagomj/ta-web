import { useEffect, useEffectEvent, useState } from 'react'

import { call } from '@/components/game/comments/call'

import { useLive } from './news'
import type { PeoplePage } from './types'

type Loaded = { url: string; page: PeoplePage } | 'error'
export type People = {
  /** `null` mientras llega la primera vez. */
  page: PeoplePage | 'error' | null
  /** Cómo va «Ver más». */
  more: 'idle' | 'loading' | 'error'
  showMore: () => void
  retry: () => void
}

/** Con quién cambiar, o quién ofrece un alma: pide, reintenta y trae más. */
export function usePeople(profile: string, soul: number, version: number): People {
  const url = `/api/intercambios/gente?${new URLSearchParams({
    profile,
    ...(soul && { alma: String(soul) }),
  })}`
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [attempt, setAttempt] = useState(0)
  /** De qué lista es: si llega otra, no dice nada de ella. */
  const [more, setMore] = useState<{ of: Loaded; state: 'loading' | 'error' } | null>(null)

  const arrived = useEffectEvent((status: number, page: PeoplePage | null) => {
    if (status === 200 && page) {
      setLoaded({ url, page })
      setMore(null)
    }
    // Al volver a pedir la misma sin red, lo que ya se veía sigue ahí.
    else setLoaded((old) => (old && old !== 'error' && old.url === url ? old : 'error'))
  })
  // Sincroniza con la red: pide la primera página al montar, en cada intento y cuando algo cambió.
  useEffect(() => {
    let alive = true
    void call<PeoplePage>(url).then(({ status, data }) => {
      if (alive) arrived(status, data)
    })
    return () => {
      alive = false
    }
  }, [url, attempt, version])
  // Con «Ver más» pulsado se queda como está: la primera página se llevaría lo de debajo.
  useLive('lists', () => {
    if (!more) setAttempt((before) => before + 1)
  })

  const shown = loaded && loaded !== 'error' && loaded.url !== url ? null : loaded
  const showMore = async () => {
    if (!shown || shown === 'error' || !shown.page.next) return
    setMore({ of: shown, state: 'loading' })
    const { status, data } = await call<PeoplePage>(
      `${shown.url}&${new URLSearchParams({ cursor: shown.page.next })}`,
    )
    if (status !== 200 || !data) {
      return setMore((old) => (old?.of === shown ? { of: shown, state: 'error' } : old))
    }
    // Quien cambió de sitio entre una página y otra no se repite.
    const known = new Set(shown.page.people.map(({ person }) => person.id))
    const longer: Loaded = {
      url: shown.url,
      page: {
        ...shown.page,
        people: [
          ...shown.page.people,
          ...data.people.filter(({ person }) => !known.has(person.id)),
        ],
        next: data.next,
      },
    }
    // Si entretanto llegó otra lista, esta respuesta ya no vale.
    setLoaded((old) => (old === shown ? longer : old))
  }

  return {
    page: shown === 'error' ? 'error' : (shown?.page ?? null),
    more: more && more.of === shown ? more.state : 'idle',
    showMore: () => void showMore(),
    retry: () => {
      setLoaded(null)
      setAttempt((before) => before + 1)
    },
  }
}
