import { startResume } from '@/components/game/resume-island'
import { SHARED_UNTIL_KEY } from '@/lib/browser-storage/keys'
import { localStore, removeKey } from '@/lib/browser-storage/storage'
import { joinWhenApart } from '@/lib/progress-sync/when-apart'
import { whenFound } from '@/lib/site/when-found'

/** Lo que pintan las misiones hechas (quest-done-island.ts). */
const QUESTS = '.qd[data-qdone], li.lq__item[data-q], li.row[data-q], .dcard-cell[data-q], .mt-who'

/**
 * Lo que arranca Premium en cualquier página, aparte de use-account-start.ts, que lo baja cualquiera con
 * sesión: lo último que tocó el personaje, para «Seguir donde ibas» (PREM-8); juntar lo que cada
 * checklist guardó aparte; y las misiones hechas en toda la web (QUEST-1..3), solo en una página que
 * las tenga.
 */
export function startPremium(): () => void {
  startResume()
  const storage = localStore()
  // Hay Premium otra vez: la fecha en que se acabó ya no vale. También la quita `applyPremium`, a la vez.
  if (storage) removeKey(storage, SHARED_UNTIL_KEY)
  const stops = [
    whenFound(
      QUESTS,
      () => void import('@/components/game/quest-done-island').then((m) => m.startQuestDone()),
    ),
    ...(storage ? [joinWhenApart(storage)] : []),
  ]
  return () => stops.forEach((stop) => stop())
}
