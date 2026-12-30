// Con quién se juega en una página que cuenta lo que lleva cada uno (PREM-9): la guía de un Dofus
// (src/components/dofus/path-progress.ts) y su índice (index-progress.ts). La elección es la de «¿Con quién
// juegas?» (team-pick.ts).

import type { StorageLike } from '@/lib/browser-storage/storage'
import { activeCharacter, type Character } from '@/lib/checklists/progress/character'
import { onServer, pickedTeam } from '@/lib/checklists/progress/team-pick'

import type { TeamProgress } from './team-progress'

export interface Party {
  active: Character
  /** El servidor del equipo, si se juega con todos. */
  team: string | null
  /** Con quién se juega: el activo o todos los del equipo. */
  who: Character[]
  /** Los del mismo servidor, si se sabe por dónde van. */
  mates: Character[]
}

/**
 * Con quién se juega, o `null` si aún no se puede decir: sin personajes, o con todo el equipo elegido y
 * sin saber qué hizo cada uno. Si la cuenta no lo da, se sigue con el activo.
 */
export function teamParty(
  storage: StorageLike,
  data: Pick<TeamProgress, 'characters' | 'state'>,
): Party | null {
  const all = data.characters()
  const active = activeCharacter(all)
  if (!all || !active) return null
  const picked = pickedTeam(storage, all)
  if (picked && data.state() === 'waiting') return null
  if (data.state() !== 'ready') return { active, team: null, who: [active], mates: [active] }
  const mates = onServer(all.list, active.server)
  return { active, team: picked, who: picked ? mates : [active], mates }
}
