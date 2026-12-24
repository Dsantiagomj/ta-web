import { useCallback, useEffect, useRef, useState } from 'react'

import { call } from '@/components/game/comments/call'

import type { OwnList } from './types'

const urlOf = (profile: string) => `/api/intercambios/lista?${new URLSearchParams({ profile })}`

/** Lo que se cambia en la lista propia: publicarla, o cuántas se guarda de un alma. */
export type ListChange = { listed?: boolean; hold?: { monsterId: number; quantity: number } }
export const saveList = (profileId: string, change: ListChange) =>
  call<OwnList>('/api/intercambios/lista', { method: 'PUT', body: { profileId, ...change } })

export const readList = (profile: string) => call<OwnList>(urlOf(profile))

/** Las repetidas de un personaje, como las tiene el servidor; `null` mientras llegan. */
export function useList(
  profile: string,
  version: number,
): [OwnList | 'error' | null, set: (list: OwnList) => void, reload: () => void] {
  const [known, setKnown] = useState<{ of: string; list: OwnList | 'error' } | null>(null)
  /** Cuántas veces se preguntó o se escribió: vale lo último. */
  const turns = useRef(0)
  const reload = useCallback(async () => {
    // Sin Premium no hay lista que pedir.
    if (!profile) return
    const turn = ++turns.current
    const { status, data } = await readList(profile)
    if (turn !== turns.current) return
    setKnown((old) => {
      if (status === 200 && data) return { of: profile, list: data }
      return old?.of === profile ? old : { of: profile, list: 'error' }
    })
  }, [profile])
  // Sincroniza con la red: pide la lista al abrir y cuando algo cambió.
  useEffect(() => {
    void reload()
  }, [reload, version])
  return [
    known?.of === profile ? known.list : null,
    (next) => {
      turns.current++
      setKnown({ of: next.profileId, list: next })
    },
    () => void reload(),
  ]
}
