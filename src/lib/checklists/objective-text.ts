// El texto de un objetivo de DofusDB tal como se lee: sin sus marcas y con el nombre de lo que
// nombra. Sin dependencias pesadas: lo usan la página de una checklist y el panel (el objetivo
// donde para un «detente aquí»).
import { objectiveStrings as s } from './objective-strings'

/** Por ID de DofusDB: los PNJ, objetos y monstruos que los objetivos nombran como {npc,123}. */
export interface ObjectiveNames {
  npc: Record<number, string>
  item: Record<number, string>
  monster: Record<number, string>
}

export const OBJECTIVE_REFERENCE = /\{(npc|item|monster),(\d+)\}/g

/**
 * El texto de un objetivo de DofusDB sin sus marcas: «{map,1::Banco real}» es «Banco real»
 * y «{npc,2351}» el nombre de ese PNJ; si no lo tenemos, «un PNJ». «en el mapa {map,1}» sin
 * nombre no dice nada y se va; «la alteración {alteration,242} activa» es el ídolo de la misión
 * (DofusDB no da su nombre en el objetivo). Otra marca sin nombre no sale.
 */
export function objectiveText(
  text: string | null | undefined,
  names: ObjectiveNames = { npc: {}, item: {}, monster: {} },
): string {
  return (text ?? '')
    .replace(/\{[a-zA-Z]+,[^{}]*?::([^{}]*)\}/g, '$1')
    .replace(/\s*en el mapa \{map,\d+\}/g, '')
    .replace(/la alteración \{alteration,\d+\} activa/g, s.idol)
    .replace(
      OBJECTIVE_REFERENCE,
      (_, kind: keyof ObjectiveNames, id: string) => names[kind][Number(id)] ?? s.unnamed[kind],
    )
    .replace(/\s*\{[a-zA-Z]+,\d+\}/g, '')
    .trim()
}
