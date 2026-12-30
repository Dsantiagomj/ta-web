// La misión de clase de una zona (docs/agents/design/achievements-dofus.md, Class quest): la fila de un
// logro en la que cada misión es de una clase. Lo dice el juego en lo que pide cada una para empezar
// («PG=5», Xelor), así que nadie la apunta a mano.

import { breedById } from '@/lib/members/breeds'

export interface ClassQuest {
  /** El de su cabeza en public/img/game/cabezas: `xelor`. */
  slug: string
  name: string
  title: string
  href: string
}

interface Asked {
  dofusId?: number | null
  name?: string | null
  startCriterion?: string | null
}

/** La única clase que puede empezarla, o nada. */
function breedOf({ startCriterion }: Asked): number | undefined {
  const ids = [...(startCriterion ?? '').matchAll(/\bPG=(\d+)/g)].map(([, id]) => Number(id))
  return ids.length === 1 ? ids[0] : undefined
}

/** La de cada clase entre las filas de los logros de una zona; `guides`, la ruta de cada misión. */
export function classQuests(
  rows: readonly (readonly Asked[])[],
  guides: ReadonlyMap<number, string>,
): ClassQuest[] {
  const row = rows.find((quests) => {
    const breeds = new Set(quests.map(breedOf))
    return quests.length > 1 && breeds.size === quests.length && !breeds.has(undefined)
  })
  const found = (row ?? [])
    .map((quest) => ({ quest, breed: breedById(breedOf(quest)) }))
    .sort((a, b) => (a.breed?.id ?? 0) - (b.breed?.id ?? 0))
    .flatMap(({ quest, breed }): ClassQuest[] => {
      const href = guides.get(quest.dofusId ?? -1)
      return breed && href && quest.name
        ? [{ slug: breed.slug, name: breed.name, title: quest.name, href }]
        : []
    })
  return found.length > 1 ? found : []
}
