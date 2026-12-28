import { useMemo, useSyncExternalStore } from 'react'

import { localStore } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  onCharacterChange,
  readCharacters,
} from '@/lib/checklists/progress/character'
import { followProgress, onProgressChange } from '@/lib/checklists/progress/follow'
import { isQuestDone, markQuest } from '@/lib/checklists/progress/quest-done'
import { isMarkDone, markChange, parseQuestMark } from '@/lib/checklists/progress/quest-mark'
import { readProgress, type Progress } from '@/lib/checklists/progress/store'

import type { PageDone } from './page-done'

// «Marcar como hecha» de una guía que no es la de la página (la siguiente misión, abierta en la
// ventana): no hay botón que pulsar, así que se guarda en el progreso del navegador, como lo hace
// quest-done-island.ts, con el personaje activo. De ahí sale para la cuenta y las checklists.

const hasIn = (progress: Progress) => (id: number) => isQuestDone(progress, id)

function watch(changed: () => void) {
  const stops = [onProgressChange(changed), onCharacterChange(changed)]
  return () => stops.forEach((stop) => stop())
}

/** `value`: lo que la guía lleva en `data-qdone`; null si no tiene misión que marcar. */
export function useStoredDone(value: string | null): PageDone | null {
  const mark = useMemo(() => (value ? parseQuestMark(value) : null), [value])
  // En un texto, para que React lo compare; vacío sin misión o sin almacenamiento.
  const text = useSyncExternalStore(
    watch,
    () => {
      const storage = localStore()
      if (!mark?.ids.length || !storage) return ''
      const who = activeCharacter(readCharacters(storage))?.name ?? ''
      return JSON.stringify([isMarkDone(mark, hasIn(readProgress(storage))), who])
    },
    () => '',
  )
  if (!mark || !text) return null
  const [is, who] = JSON.parse(text) as [boolean, string]
  const toggle = () => {
    const storage = localStore()
    if (!storage) return false
    const live = followProgress(storage, () => {})
    const { on, ids } = markChange(mark, hasIn(live.progress))
    const saved = live.update((current, now) =>
      ids.reduce((progress, id) => markQuest(progress, id, on, now), current),
    )
    live.stop()
    return saved
  }
  return { is, locked: false, who, toggle }
}
