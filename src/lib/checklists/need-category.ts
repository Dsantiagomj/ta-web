// Qué objetos se juntan para una misión y en qué grupo de «Necesitarás» van, por el tipo y el
// supertipo que les da el juego. Lo usan la página de la checklist (guide-needs.ts) y la
// importación de la progresión (scripts/import/checklists/progression-needs.ts).
import type { Checklist } from '@/payload-types'

type Need = NonNullable<NonNullable<Checklist['steps']>[number]['needs']>[number]
export type NeedCategory = NonNullable<Need['category']>

export interface ItemKind {
  typeId?: number | null
  superTypeId?: number | null
}

/**
 * Los supertipos que no se juntan para una misión: objeto de misión (se da y se gasta dentro de
 * ella), bono de rol (bendiciones, alteraciones) y seguidor (el PNJ que te acompaña). Los
 * compañeros sí van: Torre los pone como equipables.
 */
const NOT_GATHERED_SUPER_TYPES = new Set([14, 19, 20])
/** Los objetos de misión que el juego guarda entre los consumibles. */
const QUEST_ITEM_TYPES = new Set([80])

/** Si es un objeto que se junta para la misión: lo único que va en «Necesitarás». */
export function isGathered(item: ItemKind): boolean {
  return (
    !NOT_GATHERED_SUPER_TYPES.has(item.superTypeId ?? -1) &&
    !(item.typeId != null && QUEST_ITEM_TYPES.has(item.typeId))
  )
}

const SOUL_TYPES = new Set([327])
const SOUL_SUPER_TYPES = new Set([70])
const CREATURES = new Set([12])
// Amuleto, arma, anillo, cinturón, botas, escudo, sombrero, capa, Dofus o trofeo, y montura.
const EQUIPMENT = new Set([1, 2, 3, 4, 5, 7, 10, 11, 13, 23])
const COSMETICS = new Set([22])
const CONSUMABLES = new Set([6])

/** El grupo de «Necesitarás» de un objeto por su tipo y supertipo. */
export function needCategory(item: ItemKind): NeedCategory {
  const superType = item.superTypeId ?? -1
  if ((item.typeId != null && SOUL_TYPES.has(item.typeId)) || SOUL_SUPER_TYPES.has(superType)) {
    return 'souls'
  }
  if (CREATURES.has(superType)) return 'creatures'
  if (EQUIPMENT.has(superType)) return 'equipment'
  if (COSMETICS.has(superType)) return 'cosmetics'
  if (CONSUMABLES.has(superType)) return 'consumables'
  return 'resources'
}
