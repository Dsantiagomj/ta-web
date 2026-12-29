// Las mazmorras que piden varios Dofus a la vez, en «¿Vas por varios a la vez?» del índice
// (DESIGN.md, Dofus guides index). Código puro: la página las junta en el servidor y la isla
// (DofusShared) deja las que comparten los Dofus elegidos.

/** Una mazmorra que pide el Necesitarás de un Dofus. */
export interface AskedDungeon {
  id: number
  /** Su jefe, o la mazmorra si no lo tiene. */
  name: string
  /** El jefe de cuerpo entero, dibujado para esta página. */
  figure?: string
  /** Sin él, su imagen de Media, más pequeña. */
  image?: string
}

export interface SharedDungeon extends AskedDungeon {
  /** Los Dofus que la piden, por su slug y en el orden de Torre. */
  dofus: string[]
}

/** Las que piden dos Dofus o más: primero las que piden más, y a igualdad, en el orden de Torre. */
export function sharedDungeons(
  guides: readonly { slug: string; dungeons: readonly AskedDungeon[] }[],
): SharedDungeon[] {
  const byId = new Map<number, SharedDungeon>()
  for (const { slug, dungeons } of guides) {
    for (const dungeon of dungeons) {
      const known = byId.get(dungeon.id)
      if (!known) byId.set(dungeon.id, { ...dungeon, dofus: [slug] })
      else if (!known.dofus.includes(slug)) known.dofus.push(slug)
    }
  }
  return [...byId.values()]
    .filter(({ dofus }) => dofus.length > 1)
    .sort((a, b) => b.dofus.length - a.dofus.length)
}

/** Si dos o más de los elegidos piden la mazmorra. */
export const isShared = ({ dofus }: Pick<SharedDungeon, 'dofus'>, picked: ReadonlySet<string>) =>
  dofus.filter((slug) => picked.has(slug)).length > 1
