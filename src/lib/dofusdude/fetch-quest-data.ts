// Los datos del juego de una versión de dofusdude, con la forma que guarda el refresco
// (src/lib/dofusdb/refresh-game-data.ts). Los archivos se descargan de uno en uno y de cada
// fila se guardan solo los campos que se usan: juntos pesan unos 200 MB.
import { objectiveNpcIds } from '../dofusdb/quest-stages'
import type {
  LocalizedText,
  QuestData,
  RawAchievementObjective,
  RawAchievementReward,
  RawMapPosition,
  RawQuest,
  RawQuestObjective,
  RawQuestReward,
  RawQuestStep,
} from '../dofusdb/types'
import { almanaxDays } from './almanax'
import { ARCHMONSTER_FLAG, BOSS_FLAG } from './monster-flags'
import { gameRows, gameTexts, type GameRow } from './game-rows'
import { questNeed, type Recipes } from './quest-need'
import { questObjective } from './quest-objectives'
import type { DofusdudeClient, GameFile } from './release'

// Las filas de items.json que son objetos; las demás son sus efectos.
const ITEM_CLASSES = ['ItemData', 'WeaponData']

// Qué parte de las filas de una tabla puede venir sin nombre. En 2026-12 lo traen todas: si
// faltan muchos, los textos no casan y el refresco cambiaría los nombres por «Objeto 123».
const MAX_NAMELESS_SHARE = 0.02

// El «mundo» que el juego pone a los mapas de interior.
const INTERIOR_WORLD = -1

type WithId = { id: number }

const byId = <T extends WithId>(rows: T[]) => new Map(rows.map((row) => [row.id, row]))

/** Las filas con esos IDs, en su orden; las que no existen se omiten. */
const pick = <T>(rows: Map<number, T>, ids: number[]): T[] =>
  ids.flatMap((id) => {
    const row = rows.get(id)
    return row ? [row] : []
  })

/**
 * Las misiones de un objetivo de logro que DofusDB contaba como suyas: solo «Qf=1975»
 * (terminada), no «QF>600,0» (terminada más de 0 veces). De ellas sale el logro de cada misión.
 */
const finishedQuests = (criterion: string) =>
  [...criterion.matchAll(/Qf=(\d+)/g)].map((match) => Number(match[1]))

export async function fetchDofusdudeData(
  client: DofusdudeClient,
  version: string,
): Promise<QuestData> {
  const text = gameTexts(await client.file(version, 'es'))

  async function read<T>(
    name: GameFile,
    fields: string[],
    map: (row: GameRow) => T,
    classes?: string[],
  ): Promise<T[]> {
    const rows: T[] = []
    for (const row of gameRows(name, await client.file(version, name), fields, classes)) {
      rows.push(map(row))
    }
    return rows
  }

  /** Una tabla cuyas filas llevan nombre. */
  async function readNamed<T extends WithId>(
    name: GameFile,
    fields: string[],
    map: (row: GameRow, name: LocalizedText | null) => T,
    classes?: string[],
  ): Promise<T[]> {
    let nameless = 0
    const rows = await read(
      name,
      ['id', 'nameId', ...fields],
      (row) => {
        const label = text(row.nameId)
        if (!label) nameless += 1
        return map(row, label)
      },
      classes,
    )
    if (nameless > rows.length * MAX_NAMELESS_SHARE) {
      throw new Error(`${name}.json: ${nameless} de ${rows.length} filas no tienen nombre`)
    }
    return rows
  }

  const maps = byId(
    await read(
      'maps_information',
      ['id', 'posX', 'posY', 'subAreaId', 'worldMap'],
      (row): RawMapPosition => ({
        id: row.id,
        posX: row.posX,
        posY: row.posY,
        subAreaId: row.subAreaId,
        worldMap: row.worldMap,
      }),
    ),
  )
  // Cada subzona está en un solo mundo (las 560 de la 3.8.4.9): lo dicen sus mapas de exterior.
  const worldOf = new Map<number, number>()
  const positionsOf = new Map<number, { x: number; y: number }[]>()
  for (const { subAreaId, worldMap, posX, posY } of maps.values()) {
    if (subAreaId != null && worldMap != null && worldMap !== INTERIOR_WORLD) {
      worldOf.set(subAreaId, worldMap)
      if (posX == null || posY == null) continue
      const positions = positionsOf.get(subAreaId) ?? []
      // Varios mapas comparten posición (las cuevas, un piso): basta una.
      if (!positions.some(({ x, y }) => x === posX && y === posY)) {
        positionsOf.set(subAreaId, [...positions, { x: posX, y: posY }])
      }
    }
  }

  const itemTypes = byId(
    await readNamed('item_types', ['superTypeId'], (row, name) => ({
      id: row.id,
      superTypeId: row.superTypeId as number,
      name,
    })),
  )
  const items = await readNamed(
    'items',
    ['level', 'typeId', 'iconId'],
    (row, name) => {
      const type = itemTypes.get(row.typeId)
      return {
        id: row.id,
        name,
        level: row.level,
        typeId: row.typeId,
        iconId: row.iconId,
        type: type && { superTypeId: type.superTypeId, name: type.name },
      }
    },
    ITEM_CLASSES,
  )
  const itemsById = byId(items)
  const superTypeOf = (id: number) => itemsById.get(id)?.type?.superTypeId

  const recipes: Recipes = new Map(
    await read('recipes', ['resultId', 'ingredientIds', 'quantities'], (row) => [
      row.resultId as number,
      row.ingredientIds.Array.map((dofusId: number, index: number) => ({
        dofusId,
        quantity: row.quantities.Array[index] as number,
      })),
    ]),
  )

  const objectives = byId(
    await read(
      'quest_objectives',
      ['id', 'typeId', 'parameters', 'mapId', 'coords'],
      (row): RawQuestObjective => questObjective(row, text, maps),
    ),
  )
  const stepRewards = byId(
    await read(
      'quest_step_rewards',
      [
        'id',
        'levelMin',
        'levelMax',
        'experienceRatio',
        'kamasRatio',
        'kamasScaleWithPlayerLevel',
        'itemsReward',
        'emotesReward',
        'spellsReward',
        'titlesReward',
        'jobsReward',
      ],
      (row): RawQuestReward & WithId => ({
        id: row.id,
        levelMin: row.levelMin,
        levelMax: row.levelMax,
        experienceRatio: row.experienceRatio,
        kamasRatio: row.kamasRatio,
        kamasScaleWithPlayerLevel: Boolean(row.kamasScaleWithPlayerLevel),
        itemsReward: row.itemsReward.Array.map(
          (pair: { values: { Array: number[] } }) => pair.values.Array,
        ),
        emotesReward: row.emotesReward.Array,
        spellsReward: row.spellsReward.Array,
        titlesReward: row.titlesReward.Array,
        jobsReward: row.jobsReward.Array,
      }),
    ),
  )
  const steps = byId(
    await readNamed(
      'quest_steps',
      ['optimalLevel', 'duration', 'rewardsIds', 'objectiveIds'],
      (row, name): RawQuestStep => ({
        id: row.id,
        name,
        optimalLevel: row.optimalLevel,
        duration: row.duration,
        rewards: pick(stepRewards, row.rewardsIds.Array),
        objectives: pick(objectives, row.objectiveIds.Array),
      }),
    ),
  )
  const quests = await readNamed(
    'quests',
    [
      'levelMin',
      'levelMax',
      'categoryId',
      'startCriterion',
      'repeatType',
      'startPosition',
      'stepIds',
    ],
    (row, name): RawQuest => {
      const questSteps = pick(steps, row.stepIds.Array)
      return {
        id: row.id,
        name: name ?? {},
        levelMin: row.levelMin,
        levelMax: row.levelMax,
        categoryId: row.categoryId,
        startCriterion: row.startCriterion,
        repeatType: row.repeatType,
        startPosition: row.startPosition.Array,
        need: questNeed(questSteps, row.startCriterion, recipes, superTypeOf),
        steps: questSteps,
      }
    },
  )

  // Solo los PNJ y los mapas que nombra alguna misión, como hacía el refresco con DofusDB: de
  // cada PNJ se guarda también su render.
  const npcIds = new Set(quests.flatMap(objectiveNpcIds))
  const mapIds = new Set<number>()
  for (const position of quests.flatMap((quest) => quest.startPosition ?? [])) {
    if (position?.npcId != null) npcIds.add(position.npcId)
    if (position?.mapId != null) mapIds.add(position.mapId)
  }
  const npcs = await readNamed('npcs', ['look'], (row, name) => ({
    id: row.id,
    name,
    look: row.look as string,
  }))

  const achievementObjectives = byId(
    await read(
      'achievement_objectives',
      ['id', 'order', 'criterion', 'nameId'],
      (row): RawAchievementObjective => ({
        id: row.id,
        order: row.order,
        criterion: row.criterion,
        name: text(row.nameId),
      }),
    ),
  )
  const achievementRewards = byId(
    await read(
      'achievement_rewards',
      ['id', 'criterions', 'kamasRatio', 'experienceRatio', 'itemsReward', 'itemsQuantityReward'],
      (row): RawAchievementReward => ({
        id: row.id,
        criterions: row.criterions,
        kamasRatio: row.kamasRatio,
        experienceRatio: row.experienceRatio,
        itemsReward: row.itemsReward.Array,
        itemsQuantityReward: row.itemsQuantityReward.Array,
      }),
    ),
  )

  return {
    quests,
    npcs: npcs.filter((npc) => npcIds.has(npc.id)),
    mapPositions: pick(maps, [...mapIds]),
    items,
    monsters: await readNamed(
      'monsters',
      ['gfxId', 'm_flags', 'subareas', 'grades'],
      (row, name) => ({
        id: row.id,
        name,
        gfxId: row.gfxId,
        isBoss: (row.m_flags & BOSS_FLAG) !== 0,
        isMiniBoss: (row.m_flags & ARCHMONSTER_FLAG) !== 0,
        // Se guarda la primera: por ID, para que no dependa del orden del archivo.
        subareas: [...row.subareas.Array].sort((a: number, b: number) => a - b),
        grades: row.grades.Array.map(({ level }: { level: number }) => ({ level })),
      }),
    ),
    subAreas: await readNamed('subareas', ['areaId'], (row, name) => ({
      id: row.id,
      name,
      areaId: row.areaId,
      worldId: worldOf.get(row.id) ?? null,
      positions: positionsOf.get(row.id) ?? [],
    })),
    areas: await readNamed('areas', [], (row, name) => ({ id: row.id, name })),
    achievements: await readNamed(
      'achievements',
      [
        'categoryId',
        'iconId',
        'points',
        'level',
        'order',
        'descriptionId',
        'objectiveIds',
        'rewardIds',
      ],
      (row, name) => {
        const own = pick(achievementObjectives, row.objectiveIds.Array)
        return {
          id: row.id,
          name,
          need: { quests: [...new Set(own.flatMap((o) => finishedQuests(o.criterion ?? '')))] },
          categoryId: row.categoryId,
          iconId: row.iconId,
          points: row.points,
          level: row.level,
          order: row.order,
          description: text(row.descriptionId),
          objectives: own,
          rewards: pick(achievementRewards, row.rewardIds.Array),
        }
      },
    ),
    achievementCategories: await readNamed(
      'achievement_categories',
      ['parentId', 'order'],
      (row, name) => ({ id: row.id, name, parentId: row.parentId, order: row.order }),
    ),
    dungeons: await readNamed('dungeons', ['bosses', 'optimalPlayerLevel'], (row, name) => ({
      id: row.id,
      name,
      bosses: row.bosses.Array,
      optimalPlayerLevel: row.optimalPlayerLevel,
    })),
    almanax: almanaxDays(await client.file(version, 'MAPPED_ALMANAX')),
  }
}

/** Los datos de la versión más nueva que está completa. */
export async function fetchLatestGameData(client: DofusdudeClient): Promise<QuestData> {
  const version = await client.latestVersion()
  return { version, ...(await fetchDofusdudeData(client, version)) }
}
