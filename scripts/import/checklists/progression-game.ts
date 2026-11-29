// Los datos del juego que necesita la checklist de progresión para anclar cada paso, sacados de
// las colecciones de DofusDB tal como las devuelve Payload (depth 0): las misiones con sus
// objetivos en orden, los logros con sus misiones, los nombres de monstruos, PNJ y objetos, las
// mazmorras con sus jefes, la serie de misiones del alineamiento de Bonta y las dos series de
// mazmorras (la vuelta al mundo y el tornado). Sin Payload: lo prueba tests/unit.
import { corrected } from '@/lib/game-data/correction'

export interface GameObjective {
  kind: string
  monsterId: number | null
  npcId: number | null
  itemId: number | null
  quantity: number | null
  text: string | null
}

export interface GameQuest {
  dofusId: number
  name: string
  /** El logro al que cuenta, por su ID de DofusDB. */
  achievement: number | null
  criterion: string | null
  /** Los objetivos de todas sus etapas, en orden: el índice de una parada. */
  objectives: GameObjective[]
  /** Lo que DofusDB resume que pide (need.items): también lo que se fabrica, por ID de DofusDB. */
  needs: { item: number; quantity: number }[]
}

export interface GameAchievement {
  dofusId: number
  name: string
  /** Sus misiones en orden; una fila con varias es una de varias (la misión de clase). */
  rows: { name: string; quests: number[] }[]
}

export interface GameItem {
  name: string
  typeId: number | null
  superTypeId: number | null
}

export interface GameData {
  quests: Map<number, GameQuest>
  achievements: Map<number, GameAchievement>
  monsters: Map<number, string>
  npcs: Map<number, string>
  items: Map<number, GameItem>
  /** Nombre de la mazmorra → sus jefes, por ID de DofusDB. */
  dungeons: Map<string, number[]>
  /** Las misiones del alineamiento de Bonta por su número (1 a 100), de su criterio Pa. */
  bonta: Map<number, number>
  /** Las series de mazmorras, cada una con sus misiones en orden. */
  series: { name: string; quests: number[] }[]
  /** El alma de cada monstruo: su objeto «Alma capturada: …», por ID de DofusDB. */
  souls: Map<number, number>
}

type Correctable = { correction?: { name?: string | null; hidden?: boolean | null } | null }

interface QuestDoc extends Correctable {
  id: number
  dofusId: number
  name: string
  startCriterion?: string | null
  achievement?: { dofusId?: number | null } | null
  needs?: { items?: { item: number | { id: number }; quantity: number }[] | null } | null
  stages?:
    | {
        objectives?:
          | {
              kind: string
              monsterId?: number | null
              npcId?: number | null
              itemId?: number | null
              quantity?: number | null
              text?: string | null
            }[]
          | null
      }[]
    | null
}

interface AchievementDoc extends Correctable {
  dofusId: number
  name: string
  quests?: { name?: string | null; quests?: (number | { id: number })[] | null }[] | null
}

interface NamedDoc extends Correctable {
  id?: number
  dofusId: number
  name: string
}

interface ItemDoc extends NamedDoc {
  typeId?: number | null
  superTypeId?: number | null
}

interface DungeonDoc extends Correctable {
  name: string
  bosses?: (number | { id: number })[] | null
}

export interface GameDocs {
  quests: QuestDoc[]
  achievements: AchievementDoc[]
  monsters: NamedDoc[]
  npcs: NamedDoc[]
  items: ItemDoc[]
  dungeons: DungeonDoc[]
}

/**
 * Las series de mazmorras que se avanzan por toda la ruta, por los logros de sus misiones: la
 * vuelta al mundo y el tornado, que en DofusDB es una cadena de cinco logros.
 */
export const DUNGEON_SERIES: { name: string; achievements: string[] }[] = [
  {
    name: 'La vuelta al mundo en 27 mazmorras',
    achievements: ['La vuelta al mundo en 27 mazmorras'],
  },
  {
    name: 'Tornado de mazmorras',
    achievements: [
      'Primera edición de las mazmorras',
      'Mazmorras avanzadas',
      'Mazmorras tres punto cinco',
      'Siege en las mazmorras',
      'Tornado de mazmorras',
    ],
  },
]

const relationId = (value: number | { id: number }) =>
  typeof value === 'number' ? value : value.id
const nameOf = (doc: Correctable & { name: string }) => corrected(doc).name.trim()

/** El número de una misión del alineamiento de Bonta: Ps=1 (Bonta) y Pa=N-1, sin orden (Pr). */
export function bontaNumber(criterion: string | null | undefined): number | null {
  if (!criterion || /\bPr[=>]/.test(criterion)) return null
  const match = /(?:^|&)Ps=1&Pa=(\d+)(?:&|$)/.exec(criterion)
  return match ? Number(match[1]) + 1 : null
}

const SOUL = 'Alma capturada: '

export function gameData(docs: GameDocs): GameData {
  const questDofusId = new Map(docs.quests.map((quest) => [quest.id, quest.dofusId]))
  const itemDofusId = new Map(
    docs.items.flatMap((item) => (item.id === undefined ? [] : [[item.id, item.dofusId] as const])),
  )
  const quests = new Map<number, GameQuest>()
  const bonta = new Map<number, number>()
  for (const doc of docs.quests) {
    if (doc.correction?.hidden) continue
    quests.set(doc.dofusId, {
      dofusId: doc.dofusId,
      name: nameOf(doc),
      achievement: doc.achievement?.dofusId ?? null,
      criterion: doc.startCriterion ?? null,
      objectives: (doc.stages ?? []).flatMap((stage) =>
        (stage.objectives ?? []).map((objective) => ({
          kind: objective.kind,
          monsterId: objective.monsterId ?? null,
          npcId: objective.npcId ?? null,
          itemId: objective.itemId ?? null,
          quantity: objective.quantity ?? null,
          text: objective.text ?? null,
        })),
      ),
      needs: (doc.needs?.items ?? []).flatMap((row) => {
        const item = itemDofusId.get(relationId(row.item))
        return item === undefined ? [] : [{ item, quantity: row.quantity }]
      }),
    })
    const n = bontaNumber(doc.startCriterion)
    if (n !== null && !bonta.has(n)) bonta.set(n, doc.dofusId)
  }
  const achievements = new Map<number, GameAchievement>()
  for (const doc of docs.achievements) {
    if (doc.correction?.hidden) continue
    achievements.set(doc.dofusId, {
      dofusId: doc.dofusId,
      name: nameOf(doc),
      rows: (doc.quests ?? []).map((row) => ({
        name: row.name ?? '',
        quests: (row.quests ?? []).flatMap((quest) => {
          const id = questDofusId.get(relationId(quest))
          return id === undefined ? [] : [id]
        }),
      })),
    })
  }
  const names = (list: NamedDoc[]) =>
    new Map(list.filter((doc) => !doc.correction?.hidden).map((doc) => [doc.dofusId, nameOf(doc)]))
  const monsterDofusId = new Map(docs.monsters.map((monster) => [monster.id, monster.dofusId]))
  const dungeons = new Map<string, number[]>()
  for (const doc of docs.dungeons) {
    if (doc.correction?.hidden) continue
    const bosses = (doc.bosses ?? []).flatMap((boss) => {
      const id = monsterDofusId.get(relationId(boss))
      return id === undefined ? [] : [id]
    })
    dungeons.set(nameOf(doc), bosses)
  }
  const byName = new Map([...achievements.values()].map((a) => [a.name, a]))
  const series = DUNGEON_SERIES.map(({ name, achievements: list }) => ({
    name,
    quests: list.flatMap((achievement) =>
      (byName.get(achievement)?.rows ?? []).flatMap((row) => row.quests.slice(0, 1)),
    ),
  }))
  const monsters = names(docs.monsters)
  const soulItems = new Map(
    docs.items
      .filter((item) => item.name.startsWith(SOUL))
      .map((item) => [item.name.slice(SOUL.length).trim(), item.dofusId]),
  )
  const souls = new Map<number, number>()
  for (const [dofusId, name] of monsters) {
    const item = soulItems.get(name)
    if (item !== undefined) souls.set(dofusId, item)
  }
  return {
    quests,
    achievements,
    monsters,
    npcs: names(docs.npcs),
    items: new Map(
      docs.items
        .filter((doc) => !doc.correction?.hidden)
        .map((doc) => [
          doc.dofusId,
          { name: nameOf(doc), typeId: doc.typeId ?? null, superTypeId: doc.superTypeId ?? null },
        ]),
    ),
    dungeons,
    bonta,
    series,
    souls,
  }
}
