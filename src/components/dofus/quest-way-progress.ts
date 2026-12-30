// Lo que llevas del camino de un Dofus en la barra de una de sus misiones (DESIGN.md, Quest inside a Dofus
// path), solo con Premium: lo hecho por quien juega, o por todo el equipo. Fuera de React, como las
// demás islas de Premium.

import { teamParty } from '@/components/game/team-party'
import { teamProgress } from '@/components/game/team-progress'
import { localStore, readKey, sessionStore } from '@/lib/browser-storage/storage'
import { parseQuestMark } from '@/lib/checklists/progress/quest-mark'
import { dofusWayKey } from '@/lib/dofus-guides/way'

let started = false

/** Arranca la isla una vez por pestaña. Devuelve cómo pararla (los tests). */
export function startQuestWayProgress(): () => void {
  const storage = localStore()
  const way = readKey(sessionStore(), dofusWayKey)
  if (started || !storage || !way) return () => {}
  started = true

  const quests = way.quests.flatMap(({ id, stop, marks }) =>
    marks ? [{ id, stop, mark: parseQuestMark(marks) }] : [],
  )
  const paint = () => {
    const now = teamParty(storage, data)
    if (!now) return
    const done = (own: typeof quests) =>
      own.length > 0 && own.every(({ mark }) => now.who.every((one) => data.did(one, mark)))
    for (const link of document.querySelectorAll<HTMLElement>('.dbar--quest a')) {
      const { quest, stop } = link.dataset
      if (quest) link.toggleAttribute('data-done', done(quests.filter(({ id }) => id === quest)))
      if (stop) {
        link.toggleAttribute('data-done', done(quests.filter((one) => one.stop === stop)))
      }
    }
  }
  const data = teamProgress(storage, {
    ids: () => quests.flatMap(({ mark }) => mark.ids),
    paint,
  })
  data.read()
  paint()

  return () => {
    data.stop()
    started = false
  }
}
