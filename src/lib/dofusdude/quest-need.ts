// El resumen de los objetos que pide una misión, que DofusDB daba hecho (need.items) y el
// juego no: lo que se entrega, los ingredientes de lo que hay que fabricar y los objetos que
// hay que tener para empezarla. Lo que solo se enseña lo cuenta questNeeds
// (src/lib/dofusdb/quest-needs.ts), con los objetivos.
import { addQuantity } from '../dofusdb/quantities'
import type { QuantityByDofusId, RawQuest, RawQuestStep } from '../dofusdb/types'
import { BRING_ITEM, CRAFT_ITEM, SHOW_ITEM } from './quest-objectives'

/** Los ingredientes de cada objeto que se fabrica, por su ID. */
export type Recipes = Map<number, QuantityByDofusId[]>

/** El supertipo de los objetos de misión. */
const QUEST_ITEM_SUPER_TYPE = 14
/** El de las marcas internas del juego («[!] Quête 2175 objet 001»), que nadie ve. */
const INTERNAL_SUPER_TYPE = 26

// «PO=19407» en el criterio de inicio: llevar ese objeto encima.
const HELD_ITEM = /PO=(\d+)/g

export function questNeed(
  steps: RawQuestStep[],
  startCriterion: string,
  recipes: Recipes,
  superTypeOf: (dofusId: number) => number | undefined,
): NonNullable<RawQuest['need']> {
  const need: QuantityByDofusId[] = []
  const objectives = steps.flatMap((step) => step.objectives ?? [])
  const crafted = new Set(
    objectives.flatMap(({ typeId, parameters }) =>
      typeId === CRAFT_ITEM ? [parameters?.parameter0] : [],
    ),
  )
  // Una pieza que la misión manda fabricar no se trae: se piden sus ingredientes.
  const addIngredients = (dofusId: number, times: number) => {
    for (const ingredient of recipes.get(dofusId) ?? []) {
      if (crafted.has(ingredient.dofusId)) continue
      addQuantity(need, ingredient.dofusId, ingredient.quantity * times)
    }
  }
  for (const { typeId, parameters } of objectives) {
    const { parameter0 = 0, parameter1 = 0, parameter2 = 0 } = parameters ?? {}
    if (typeId === CRAFT_ITEM) addIngredients(parameter0, parameter1)
    if (typeId === BRING_ITEM) addQuantity(need, parameter1, parameter2)
    // Un objeto de misión con receta no se compra: aunque ningún objetivo diga «Fabrica», hay
    // que hacerlo. Si otro lo dice, sus ingredientes ya están contados.
    const handed = typeId === BRING_ITEM || typeId === SHOW_ITEM
    if (handed && superTypeOf(parameter1) === QUEST_ITEM_SUPER_TYPE && !crafted.has(parameter1)) {
      addIngredients(parameter1, parameter2)
    }
  }
  for (const [, match] of startCriterion.matchAll(HELD_ITEM)) {
    const id = Number(match)
    if (superTypeOf(id) === INTERNAL_SUPER_TYPE) continue
    // Si además se entrega, es el mismo.
    if (!need.some(({ dofusId }) => dofusId === id)) addQuantity(need, id, 1)
  }

  return {
    items: need.map(({ dofusId }) => dofusId),
    quantities: need.map(({ quantity }) => quantity),
  }
}
