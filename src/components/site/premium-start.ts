import { startResume } from '@/components/game/resume-island'
import { whenFound } from '@/lib/site/when-found'

/** Lo que pintan las misiones hechas (quest-done-island.ts). */
const QUESTS = '.qd[data-qdone], .lo [data-q], li.row[data-q], .mt-who'
/** Las páginas de los Dofus: su guía, su índice y una misión de su camino. */
const DOFUS = '.dwho, .dgal__cell, [data-dofus] .dbar--quest'

/**
 * Lo que arranca Premium en cualquier página, aparte de use-account-start.ts, que lo baja cualquiera con
 * sesión: lo último que tocó el personaje, para «Seguir donde ibas» (PREM-8), y las misiones hechas
 * en toda la web (QUEST-1..3), cada isla solo en una página que las tenga.
 */
export function startPremium(): () => void {
  startResume()
  const stops = [
    whenFound(
      QUESTS,
      () => void import('@/components/game/quest-done-island').then((m) => m.startQuestDone()),
    ),
    whenFound(
      DOFUS,
      () => void import('@/components/dofus/start-progress').then((m) => m.startDofusProgress()),
    ),
  ]
  return () => stops.forEach((stop) => stop())
}
