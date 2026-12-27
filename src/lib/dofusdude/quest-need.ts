// El resumen de los objetos que pide una misión, que DofusDB daba hecho (need.items) y el
// juego no: lo que se entrega, los ingredientes de lo que hay que fabricar y los objetos que
// hay que tener para empezarla. Lo que solo se enseña lo cuenta questNeeds
// (src/lib/dofusdb/quest-needs.ts), con los objetivos.
import { addQuantity } from '../dofusdb/quantities'
import type { QuantityByDofusId, RawQuest, RawQuestStep } from '../dofusdb/types'
import { BRING_ITEM, CRAFT_ITEM, SHOW_ITEM } from './quest-objectives'

/** Los ingredientes de cada objeto que se fabrica, por su ID. */
export type Recipes = Map<number, QuantityByDofusId[]>

// «PO=19407» en el criterio de inicio: llevar ese objeto encima.
const HELD_ITEM = /PO=(\d+)/g

export function questNeed(
  steps: RawQuestStep[],
  startCriterion: string,
  recipes: Recipes,
  isQuestItem: (dofusId: number) => boolean,
): NonNullable<RawQuest['need']> {
  const need: QuantityByDofusId[] = []
  const addIngredients = (dofusId: number, times: number) => {
    for (const ingredient of recipes.get(dofusId) ?? []) {
      addQuantity(need, ingredient.dofusId, ingredient.quantity * times)
    }
  }

  const objectives = steps.flatMap((step) => step.objectives ?? [])
  const crafted = new Set(
    objectives.flatMap(({ typeId, parameters }) =>
      typeId === CRAFT_ITEM ? [parameters?.parameter0] : [],
    ),
  )
  for (const { typeId, parameters } of objectives) {
    const { parameter0 = 0, parameter1 = 0, parameter2 = 0 } = parameters ?? {}
    if (typeId === CRAFT_ITEM) addIngredients(parameter0, parameter1)
    if (typeId === BRING_ITEM) addQuantity(need, parameter1, parameter2)
    // Un objeto de misión con receta no se compra: aunque ningún objetivo diga «Fabrica», hay
    // que hacerlo. Si otro lo dice, sus ingredientes ya están contados.
    if ((typeId === BRING_ITEM || typeId === SHOW_ITEM) && isQuestItem(parameter1)) {
      if (!crafted.has(parameter1)) addIngredients(parameter1, parameter2)
    }
  }
  for (const [, id] of startCriterion.matchAll(HELD_ITEM)) addQuantity(need, Number(id), 1)

  return {
    items: need.map(({ dofusId }) => dofusId),
    quantities: need.map(({ quantity }) => quantity),
  }
}
