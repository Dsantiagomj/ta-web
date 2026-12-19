import type { ImageAsset } from '../../components/ui/types'

/**
 * Planificador de Dofus (PREM-10): lo que el servidor manda a la isla y lo que la ruta
 * devuelve. Las misiones van por su ID de DofusDB, la misma clave del progreso
 * (`ta-web:progress`, quest-done.ts); las mazmorras, por el ID de Payload de `dungeons`.
 */

/** Una misión que la ruta puede pedir: de un Dofus elegido o un prerrequisito de una. */
export type PlannerQuest = {
  /** ID de DofusDB: la clave del progreso. */
  id: number
  title: string
  /** Slug de su guía; null si la misión no tiene guía en la web. */
  slug: string | null
  level: number
  /** Área de la subzona donde empieza (subareas.areaName); null sin lugar fijo. */
  zone: string | null
  npc: string | null
  x: number | null
  y: number | null
  /** La cara del PNJ que la da (render del PNJ, mirando a la derecha). */
  giver: ImageAsset | null
  /** IDs de DofusDB de las misiones que hay que terminar antes. */
  prereqs: number[]
  /** IDs de las mazmorras que pide su guía en «Necesitarás». */
  dungeons: number[]
  /** Los objetos que pide su guía en «Necesitarás» (lista de compras, PREM-11). */
  needs: PlannerNeed[]
}

/** Un objeto que pide alguna guía de la ruta, por su ID de Payload. */
export type PlannerItem = {
  id: number
  name: string
  icon: ImageAsset | null
  /** Un objeto de misión (DofusDB super tipo 14) que nombra una nota: no se compra. */
  quest?: true
}

/**
 * Lo que pide la guía de una misión de un objeto, contado como «Necesitarás en total» de esa
 * guía sola (src/lib/achievements/page.ts): la cantidad de la nota de Torre gana a la enlazada.
 */
export type PlannerNeed = {
  /** ID de Payload del objeto: la clave de `PlannerData.items` y de lo que se tiene. */
  item: number
  /** null: lo nombra una nota que no dice cuántos. */
  quantity: number | null
  /** El paréntesis de la nota («opcional», la receta). */
  detail?: string
  /**
   * Basta con tenerlo: un equipable que la misión no se queda. Entre varias misiones no se
   * suma: vale lo que pida la que más.
   */
  held?: true
}

export type PlannerDungeon = {
  id: number
  name: string
  /** La imagen de la mazmorra o la de su jefe. */
  boss: ImageAsset | null
  /** El nivel de la mazmorra (`dungeons.level`); null si no lo tiene. */
  level: number | null
}

/** Una opción de una mazmorra que pide la guía de un Dofus: la mazmorra y, si va por nivel, el
 * rango tal cual lo escribió Torre («Nivel 80 al 114»). */
export type PlannerDungeonOption = { dungeon: number; range?: string }

/**
 * Una mazmorra que pide la guía de un Dofus en «Necesitarás» (PREM-10 S7). Con una opción, esa
 * mazmorra; con varias, una de ellas según el nivel del personaje («Nivel 80 al 114:
 * Malefíscof.», «Nivel 115 al 139: Fraktal.»…). Las notas que no casan con una mazmorra
 * (llaves, «Hacer mazmorras de nivel 200…») no están.
 */
export type PlannerDofusDungeon = { options: PlannerDungeonOption[] }

export type PlannerDofus = {
  slug: string
  name: string
  egg: ImageAsset | null
  /** Las filas de misiones de la guía, en orden: varias en una fila son alternativas. */
  rows: number[][]
  /** Las mazmorras que pide su guía en «Necesitarás», en su orden. */
  dungeons: PlannerDofusDungeon[]
}

export type PlannerData = {
  dofus: PlannerDofus[]
  /** Por ID de DofusDB, en texto (como en el progreso). */
  quests: Record<string, PlannerQuest>
  dungeons: Record<string, PlannerDungeon>
  /** Los objetos de `PlannerQuest.needs`, por su ID de Payload en texto. */
  items: Record<string, PlannerItem>
}

/** Una misión en la ruta, con los Dofus elegidos que la piden (vacío: es un requisito). */
export type RouteQuest = { id: number; dofus: string[] }

/** Una mazmorra que se hace una vez con todas estas misiones activas a la vez. */
export type RouteRun = { dungeon: number; quests: number[] }

export type RouteStop =
  /** Una zona: sus misiones, en orden. zone null: sin lugar fijo. */
  | { kind: 'zone'; zone: string | null; quests: RouteQuest[] }
  /** «Mazmorras juntas»: avanzar estas misiones hasta la mazmorra y hacer cada una una vez. */
  | { kind: 'dungeons'; quests: RouteQuest[]; runs: RouteRun[] }

export type Route = {
  stops: RouteStop[]
  /** Misiones en la ruta. */
  total: number
  /** Pasadas por mazmorra que se ahorran: por cada mazmorra juntada, sus misiones menos una. */
  saved: number
}

/**
 * Una fila de «Antes de empezar» (S7): una mazmorra que piden los Dofus elegidos y que ninguna
 * misión suya pide. key es la clave con que se marca hecha (sus mazmorras, ordenadas y unidas
 * con «-»); dofus, los slugs de los Dofus elegidos que la piden; level, el más bajo de sus
 * opciones (null si ninguna lo tiene).
 */
export type BeforeDungeon = {
  key: string
  options: PlannerDungeonOption[]
  dofus: string[]
  level: number | null
}
