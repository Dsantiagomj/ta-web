import { useCallback, useEffect, useState } from 'react'

import type { Adventure } from '@/lib/members/adventures'
import { apiFetch } from '@/lib/site/api-fetch'

export type KnownAdventures = { profile: string; list: Adventure[] }

/**
 * Las aventuras de un personaje: las que trajo la página o, si se juega con otro, las que contesta
 * /api/cuenta/aventuras. `undefined` mientras llegan; cada personaje se pide una vez.
 */
export function useAdventures(profile: string | undefined, known: KnownAdventures | null) {
  const [read, setRead] = useState<Record<string, Adventure[] | 'failed'>>(
    known ? { [known.profile]: known.list } : {},
  )
  const state = profile === undefined ? [] : read[profile]
  const missing = state === undefined

  // Lo que sabe el servidor de ese personaje.
  useEffect(() => {
    if (profile === undefined || !missing) return
    const stop = new AbortController()
    void apiFetch<{ adventures: Adventure[] }>(`/api/cuenta/aventuras?profile=${profile}`, {
      signal: stop.signal,
    }).then(({ ok, data }) => {
      if (stop.signal.aborted) return
      setRead((all) => ({ ...all, [profile]: ok && data ? data.adventures : 'failed' }))
    })
    return () => stop.abort()
  }, [profile, missing])

  const retry = useCallback(() => {
    setRead((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== profile)))
  }, [profile])
  return { state, retry }
}
