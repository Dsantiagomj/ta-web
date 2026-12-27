// Los objetivos de misión de dofusdude con la forma que lee el refresco: el juego guarda su
// tipo y sus parámetros, y el texto con sus marcas («Ve a ver a {npc,2351}») se monta aquí,
// igual que lo daba DofusDB, porque las guías y las checklists ya lo leen así.
import type { LocalizedText, RawMapPosition, RawQuestObjective } from '../dofusdb/types'
import type { GameRow } from './game-rows'

type Texts = (id: unknown) => LocalizedText | null
type Parameters = Record<`parameter${0 | 1 | 2 | 3 | 4}`, number>

// Los tipos de objetivo del juego que hacen falta por su número (quest_objective_types.json).
export const BRING_ITEM = 3
export const SHOW_ITEM = 2
export const CRAFT_ITEM = 17

// Una coordenada sin valor: el entero más bajo de 32 bits.
const NO_COORDINATE = -2_147_483_648

const spanish = (es: string): LocalizedText => ({ es })

const TEXTS: Record<number, (p: Parameters, text: Texts) => LocalizedText | null> = {
  // Los dos libres: el parámetro es el ID de su texto.
  0: (p, text) => text(p.parameter0),
  10: (p, text) => text(p.parameter0),
  1: (p) => spanish(`Ve a ver a {npc,${p.parameter0}}`),
  [SHOW_ITEM]: (p) =>
    spanish(`Enséñale a {npc,${p.parameter0}}: ${p.parameter2} x {item,${p.parameter1}}`),
  [BRING_ITEM]: (p) =>
    spanish(`Entrégale a {npc,${p.parameter0}}: ${p.parameter2} x {item,${p.parameter1}}`),
  4: (p, text) => spanish(`Descubre el mapa: ${text(p.parameter0)?.es ?? ''}`),
  5: (p) => spanish(`Explora la zona {subarea,${p.parameter0}}`),
  6: (p) => {
    const alteration = p.parameter3 ? ` con la alteración {alteration,${p.parameter3}} activa` : ''
    return spanish(
      `Vence a ${p.parameter1} x {monster,${p.parameter0}} en un solo combate${alteration}`,
    )
  },
  9: (p) => spanish(`Vuelve a ver a {npc,${p.parameter0}}`),
  12: (p) =>
    spanish(`Lleva ${p.parameter2} alma(s) de {monster,${p.parameter1}} a {npc,${p.parameter0}}`),
  14: (p) => spanish(`Vence ${p.parameter1} x {monster,${p.parameter0}}`),
  16: (p, text) => {
    const name = text(p.parameter3)?.es
    const map = `{map,${p.parameter2}${name ? `::${name}` : ''}}`
    return spanish(
      `Vence a ${p.parameter1} x {monster,${p.parameter0}} en el mapa ${map} en un solo combate`,
    )
  },
  [CRAFT_ITEM]: (p) =>
    spanish(`Fabrica ${p.parameter1} {item,${p.parameter0}} y cierra la interfaz`),
}

const coordinate = (value: number) => (value === NO_COORDINATE ? null : value)

/** Un objetivo de quest_objectives.json. Uno de un tipo nuevo se queda sin texto. */
export function questObjective(
  row: GameRow,
  text: Texts,
  maps: Map<number, RawMapPosition>,
): RawQuestObjective {
  // La tabla de mapas tiene una fila 0, que no es un mapa: es que el objetivo no tiene.
  const map = row.mapId > 0 ? maps.get(row.mapId) : undefined
  return {
    id: row.id,
    className: row.className,
    typeId: row.typeId,
    parameters: row.parameters,
    text: TEXTS[row.typeId]?.(row.parameters, text) ?? null,
    mapId: row.mapId,
    coords: { x: coordinate(row.coords.x), y: coordinate(row.coords.y) },
    map: map ? { posX: map.posX, posY: map.posY, subAreaId: map.subAreaId } : null,
  }
}
