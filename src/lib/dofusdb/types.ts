// Lo que leemos de las respuestas de DofusDB. Cada fila trae muchos más campos; solo se
// tipan los que usamos.
import type { AlmanaxDayData } from '../dofusdude/almanax'

/** Textos traducidos de DofusDB: { es, fr, en, de, pt }. */
export type LocalizedText = Partial<Record<'es' | 'fr' | 'en' | 'de' | 'pt', string>>

export interface RawQuest {
  id: number
  name: LocalizedText
  levelMin?: number | null
  levelMax?: number | null
  categoryId?: number | null
  startCriterion?: string | null
  /** Cada cuánto se repite: 0, nunca; 1, cada día; 2, cada semana; 3, las ofrendas del Almanax. */
  repeatType?: number | null
  startPosition?: ({ mapId?: number | null; npcId?: number | null } | null)[] | null
  /** Resumen de DofusDB: objetos que pide la misión, con sus cantidades en el mismo orden. */
  need?: { items?: number[] | null; quantities?: number[] | null } | null
  steps?: RawQuestStep[] | null
}

export interface RawQuestStep {
  id: number
  name?: LocalizedText | null
  optimalLevel: number
  duration: number
  /** Varias entradas por tramos de nivel; la última es la del nivel más alto. */
  rewards?: RawQuestReward[] | null
  objectives?: RawQuestObjective[] | null
}

export interface RawQuestReward {
  /** El tramo de nivel del personaje; -1 en los dos, para todos los niveles. */
  levelMin?: number | null
  levelMax?: number | null
  experienceRatio: number
  kamasRatio: number
  /** Los kamas van con el nivel del personaje, no con el óptimo de la etapa. */
  kamasScaleWithPlayerLevel?: boolean | null
  /** Pares [ID del objeto, cantidad]. */
  itemsReward?: number[][] | null
  emotesReward?: number[] | null
  spellsReward?: number[] | null
  titlesReward?: number[] | null
  jobsReward?: number[] | null
}

/** Un objetivo de etapa. El significado de parameter0… depende de className. */
export interface RawQuestObjective {
  id: number
  className: string
  /**
   * El tipo de objetivo del juego. Separa lo que una misma clase junta: en
   * QuestObjectiveBringItemToNpcData, 2 es «Enséñale» (el objeto se queda) y 3 «Entrégale».
   */
  typeId?: number | null
  parameters?: Partial<Record<`parameter${0 | 1 | 2 | 3 | 4}`, number>> | null
  /** Con marcas por nombrar, como «Entrégale a {npc,2646}: 4 x {item,15712}». */
  text?: LocalizedText | null
  /** 0 si el objetivo no tiene mapa. */
  mapId?: number | null
  /** Las coordenadas de los objetivos sin mapa. */
  coords?: { x?: number | null; y?: number | null } | null
  /** El mapa del objetivo, que DofusDB añade por mapId. */
  map?: { posX?: number | null; posY?: number | null; subAreaId?: number | null } | null
  /** Lo que el objetivo suma al need.items de la misión, según DofusDB. */
  need?: { generated?: { items?: number[] | null; quantities?: number[] | null } | null } | null
}

export interface RawItem {
  id: number
  name?: LocalizedText | null
  level?: number | null
  typeId?: number | null
  iconId?: number | null
  /**
   * El tipo del objeto, que DofusDB añade por typeId: el supertipo para agrupar y el nombre
   * («Piel») para decir de qué se trata.
   */
  type?: { superTypeId?: number | null; name?: LocalizedText | null } | null
}

/** Una mazmorra de DofusDB: su nombre y los IDs de sus jefes (monstruos), en su orden. */
export interface RawDungeon {
  id: number
  name?: LocalizedText | null
  bosses?: number[] | null
  /** El nivel de la mazmorra: acota el grado del jefe que se lucha en ella. */
  optimalPlayerLevel?: number | null
}

export interface RawMonster {
  id: number
  name?: LocalizedText | null
  /** El ID de su imagen; DofusDB lo llama gfxId. */
  gfxId?: number | null
  isBoss?: boolean | null
  /** Archimonstruo. */
  isMiniBoss?: boolean | null
  subareas?: number[] | null
  grades?: { level?: number | null }[] | null
}

/** Un objeto o monstruo por su ID de DofusDB, con su cantidad. */
export interface QuantityByDofusId {
  dofusId: number
  quantity: number
}

/** Recompensas de una misión para un personaje de nivel 200. */
export interface QuestRewards {
  experience: number
  /** La XP en el nivel óptimo de cada etapa: el principio del rango. */
  experienceMin: number
  kamas: number
  items: QuantityByDofusId[]
  emoteIds: number[]
  spellIds: number[]
  titleIds: number[]
  jobIds: number[]
  /**
   * Una recompensa por tramo de nivel, de menor a mayor, cuando los objetos cambian según el
   * nivel (misiones de evento). Vacía si la misión da lo mismo a todos los niveles.
   */
  byLevel: QuestLevelRewards[]
}

/** Lo que da la misión a un personaje del tramo: la XP y los kamas de su nivel más alto. */
export interface QuestLevelRewards {
  levelMin: number
  levelMax: number
  experience: number
  kamas: number
  items: QuantityByDofusId[]
}

/** Lo que pide una misión, sacado de need.items y de los objetivos de sus etapas. */
export interface QuestNeeds {
  items: QuantityByDofusId[]
  monsters: QuantityByDofusId[]
  /** Algún objetivo pide descubrir un mapa o una zona. */
  walksMaps: boolean
}

export interface RawNpc {
  id: number
  name?: LocalizedText | null
  /** Su apariencia, como «{74||3=12993798,4=16707303}»: lo que pinta el renderizador. */
  look?: string | null
}

/** Un mapa del juego: `id` es el mapId y posX/posY sus coordenadas. */
export interface RawMapPosition {
  id: number
  posX?: number | null
  posY?: number | null
  subAreaId?: number | null
  /** El mundo del juego; -1, un interior. */
  worldMap?: number | null
}

/** Una subzona («Ciudad de Astrub»), dentro de un área. */
export interface RawSubArea {
  id: number
  name?: LocalizedText | null
  areaId?: number | null
  /** El mundo del juego donde está; null, si todos sus mapas son interiores. */
  worldId?: number | null
  /** Las posiciones de sus mapas de exterior, sin repetir. */
  positions?: { x: number; y: number }[] | null
}

/** Un área («Astrub»): la zona de la misión. */
export interface RawArea {
  id: number
  name?: LocalizedText | null
}

/** Un logro; need.quests son sus misiones, en el orden del juego. */
export interface RawAchievement {
  id: number
  name?: LocalizedText | null
  slug?: LocalizedText | null
  need?: { quests?: number[] | null } | null
  categoryId?: number | null
  iconId?: number | null
  points?: number | null
  level?: number | null
  /** Su orden dentro de la categoría. */
  order?: number | null
  /** «Alcanzar el nivel 10 de un alineamiento.» */
  description?: LocalizedText | null
  /** Los objetivos, que DofusDB añade a cada logro: lo que el juego cuenta para darlo. */
  objectives?: (RawAchievementObjective | null)[] | null
  /** Las recompensas, que DofusDB también añade. */
  rewards?: (RawAchievementReward | null)[] | null
}

/** Un objetivo de logro: «(Qf=1975)» es terminar esa misión, «(OA=1671)» tener ese logro. */
export interface RawAchievementObjective {
  id: number
  order?: number | null
  criterion?: string | null
  name?: LocalizedText | null
}

/** Una fila de recompensas; criterions puede limitarla a un tramo de nivel (PL>150&PL<201). */
export interface RawAchievementReward {
  id: number
  criterions?: string | null
  kamasRatio?: number | null
  experienceRatio?: number | null
  itemsReward?: number[] | null
  itemsQuantityReward?: number[] | null
}

/** Una categoría de logros («Astrub», dentro de «Misiones»). */
export interface RawAchievementCategory {
  id: number
  name?: LocalizedText | null
  /** 0 en las categorías de primer nivel. */
  parentId?: number | null
  order?: number | null
}

/** Los datos del juego que guarda el refresco (refresh-game-data.ts). */
export interface QuestData {
  /** La versión de los datos, como «3.8.4.9». */
  version?: string
  quests: RawQuest[]
  npcs: RawNpc[]
  mapPositions: RawMapPosition[]
  items: RawItem[]
  monsters: RawMonster[]
  /** Todas las subzonas y áreas: la zona de la misión y la de cada objetivo. */
  subAreas?: RawSubArea[]
  areas?: RawArea[]
  /** Todos los logros: de ellos sale el logro de cada misión y su posición. */
  achievements?: RawAchievement[]
  /** Todas las categorías de logros: las zonas y grupos de los metalogros. */
  achievementCategories?: RawAchievementCategory[]
  /** Todas las mazmorras, con sus jefes: «Necesitarás en total» pinta el jefe. */
  dungeons?: RawDungeon[]
  /** Los días del Almanax, un año por delante. */
  almanax?: AlmanaxDayData[]
}

/** Un logro del juego que pide este, directamente o a través de otro. */
export interface MappedMetaAchievement {
  dofusId: number
  name: string
  points: number | null
  /** Cuántos logros pide. */
  achievements: number
  iconId: number | null
}

/** Los datos de un logro para la colección achievements. */
export interface MappedAchievement {
  dofusId: number
  name: string
  iconId: number | null
  points: number | null
  level: number | null
  order: number | null
  categoryDofusId: number | null
  /** Una fila por misión del logro; varias misiones en una fila son alternativas. */
  quests: { name: string | null; questDofusIds: number[] }[]
  /** Lo que pide el logro en el juego, o null si DofusDB no lo dice. */
  description: string | null
  /**
   * El nombre de cada objetivo, en orden, también los que no son misiones («Alineamiento
   * 10», «Nivel 30»): la página de un logro sin misiones los enseña en su lugar.
   */
  objectives: string[]
  rewards: { experience: number; kamas: number; items: QuantityByDofusId[] }
  countsFor: MappedMetaAchievement[]
}

/** Los datos de una categoría para la colección achievement-categories. */
export interface MappedAchievementCategory {
  dofusId: number
  name: string
  parentDofusId: number | null
  order: number | null
}

/** El logro de una misión y su posición en él (misión 2 de 3). */
export interface QuestAchievement {
  dofusId: number
  name: string
  /** El slug de su página, como en la web de Torre: la-ocasion-hace-al-ladron. */
  slug: string
  position: number
  total: number
}

/** Los datos de un PNJ para la colección npcs. */
export interface MappedNpc {
  dofusId: number
  name: string
  look: string | null
}

/**
 * La clase de un objetivo, como la pinta el checklist: hablar, entregar, enseñar, pelear…
 * `bring` es entregar un objeto o llevar almas; `show`, enseñar un objeto que se queda.
 */
export type QuestObjectiveKind = 'free' | 'npc' | 'bring' | 'show' | 'fight' | 'map' | 'craft'

/** Un objetivo de etapa, con los IDs de DofusDB de lo que nombra. */
export interface MappedQuestObjective {
  dofusId: number
  kind: QuestObjectiveKind
  /** El texto de DofusDB tal cual, con sus marcas ({npc,2646}) sin resolver. */
  text: string | null
  npcId: number | null
  monsterId: number | null
  itemId: number | null
  /** Cuántos objetos o monstruos pide. */
  quantity: number | null
  mapId: number | null
  x: number | null
  y: number | null
  subAreaId: number | null
}

/** Una etapa de misión con sus objetivos en el orden del checklist. */
export interface MappedQuestStage {
  dofusId: number
  name: string | null
  objectives: MappedQuestObjective[]
}

/** Los datos de una misión para la colección quests, más sus prerrequisitos por ID de DofusDB. */
export interface MappedQuest {
  dofusId: number
  name: string
  levelMin: number | null
  levelMax: number | null
  categoryId: number | null
  startCriterion: string | null
  /** Si se repite cada día o cada semana. */
  repeats: 'daily' | 'weekly' | null
  startPositions: {
    npcId: number | null
    npcName: string | null
    mapId: number | null
    x: number | null
    y: number | null
    /** La subzona del mapa, de map-positions. */
    subAreaId: number | null
  }[]
  /** El área del mapa de inicio («Astrub»), o null. */
  zone: string | null
  achievement: QuestAchievement | null
  prerequisiteDofusIds: number[]
  rewards: QuestRewards
  needs: QuestNeeds
  /**
   * Las etapas y sus objetivos. El progreso de una misión es un índice sobre los objetivos
   * aplanados, el mismo que guardaba el checklist antiguo.
   */
  stages: MappedQuestStage[]
}

/** Los datos de un objeto para la colección items. */
export interface MappedItem {
  dofusId: number
  name: string
  level: number | null
  typeId: number | null
  /** Qué es: «Piel», «Sombrero». */
  typeName: string | null
  /** 14 son los objetos de misión. */
  superTypeId: number | null
  iconId: number | null
}

/** Los datos de un monstruo para la colección monsters. */
export interface MappedDungeon {
  dofusId: number
  name: string
  /** Los jefes, por el ID de Payload de su monstruo. */
  bosses: number[]
  level: number | null
}

export interface MappedMonster {
  dofusId: number
  name: string
  iconId: number | null
  /** El nivel de cada grado, en el orden de DofusDB. */
  levels: number[]
  boss: boolean
  archmonster: boolean
  /** Su primera subzona, por su ID de DofusDB. */
  subAreaId: number | null
}
