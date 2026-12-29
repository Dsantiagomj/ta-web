// El refresco entero de los datos del juego, de la última versión de dofusdude
// (src/lib/dofusdude/), en el orden en que se necesitan:
// objetos, monstruos, mazmorras y misiones; subzonas; logros; PNJ; el Almanax; los metalogros y páginas
// de logro que falten, y las imágenes que pinta alguna guía. Lo corren `pnpm data:refresh`,
// la tarea programada de Railway y el botón del panel (src/lib/game-data/refresh-runs.ts).
// Solo escribe lo que cambia, nunca borra, y escribe sin cuenta: la «Corrección de Torre»
// de cada dato se queda como está (src/collections/torre-correction.ts).
import type { Payload } from 'payload'

import { ensureAchievementPages, type EnsurePagesCounts } from '../achievements/ensure-pages'
import { fetchLatestGameData } from '../dofusdude/fetch-quest-data'
import { releaseImages } from '../dofusdude/images'
import { createDofusdudeClient } from '../dofusdude/release'
import { checkLostRows, type LostRows } from '../game-data/lost-rows'
import { refreshChecklistIcons } from './checklist-icons'
import { type FetchGameImages, gameImageTargets, refreshGameImages } from './game-images'
import { refreshAlmanax } from './refresh-almanax'
import { refreshAchievements } from './refresh-achievements'
import { type FetchRender, refreshNpcs } from './refresh-npcs'
import { DEFAULT_WRITE_CONCURRENCY, refreshQuests, type UpsertCounts } from './refresh-quests'
import { refreshSubAreas } from './refresh-subareas'
import type { QuestData } from './types'

/** Las colecciones que escribe el refresco, en su orden. */
export const GAME_DATA_COLLECTIONS = [
  'quests',
  'items',
  'monsters',
  'dungeons',
  'subareas',
  'achievement-categories',
  'achievements',
  'npcs',
  'almanax-days',
] as const
export type GameDataCollection = (typeof GAME_DATA_COLLECTIONS)[number]

export interface GameDataSummary {
  /** La versión de los datos; falta en los resúmenes de antes de 2026-12-27. */
  version?: string
  /** Lo guardado que ya no viene en los datos; el siguiente refresco lo descuenta. */
  lost?: LostRows
  collections: Record<GameDataCollection, UpsertCounts>
  /** Iconos, renders e imágenes: subidos, encontrados ya en Media y que no se pudieron descargar. */
  images: { imported: number; reused: number; failed: number }
  /** Metalogros y páginas de logro creados «En preparación». */
  newPages: EnsurePagesCounts
  /** Referencias a filas que no existen; se omiten. */
  missing: {
    prerequisites: number
    items: number
    monsters: number
    bosses: number
    quests: number
  }
}

export interface RefreshGameDataOptions {
  /** De dónde salen los datos; por defecto, la última versión de dofusdude. */
  fetchData?: () => Promise<QuestData>
  /** Los iconos de objetos, monstruos y logros; por defecto, los de esa misma versión. */
  fetchImages?: FetchGameImages
  /** Descarga de los renders de los PNJ; por defecto, de DofusDB. */
  fetchRender?: FetchRender
  concurrency?: number
  log?: (message: string) => void
  now?: Date
}

/**
 * Refresca todos los datos del juego y devuelve lo que hizo en cada colección. Lanza si no
 * hay de dónde descargarlos, si no traen mucho de lo que ya hay (checkLostRows), si la base
 * falla o si demasiadas filas de una colección no se guardan; lo ya guardado se queda y el
 * siguiente refresco sigue desde ahí.
 */
export async function refreshGameData(
  payload: Payload,
  options: RefreshGameDataOptions = {},
): Promise<GameDataSummary> {
  const log = options.log ?? (() => {})
  const concurrency = options.concurrency ?? DEFAULT_WRITE_CONCURRENCY
  const now = options.now ?? new Date()
  const dofusdude = createDofusdudeClient({ log })
  const fetchData = options.fetchData ?? (() => fetchLatestGameData(dofusdude))
  const write = { concurrency, log, now }

  log('Descargando los datos del juego…')
  const data = await fetchData()
  if (data.version) log(`Versión ${data.version} del juego.`)
  const fetchImages = options.fetchImages ?? releaseImages(dofusdude, data.version)
  const lost = await checkLostRows(payload, data)

  log('Guardando objetos, monstruos, mazmorras y misiones…')
  const quests = await refreshQuests(payload, data, write)

  log('Guardando las subzonas con su área…')
  const subareas = await refreshSubAreas(
    payload,
    { subAreas: data.subAreas ?? [], areas: data.areas ?? [] },
    write,
  )

  log('Guardando los logros de misiones y eventos e importando sus iconos…')
  const achievements = await refreshAchievements(
    payload,
    { achievements: data.achievements ?? [], categories: data.achievementCategories ?? [] },
    { ...write, fetchImages },
  )

  log('Guardando los PNJ e importando sus renders…')
  const npcs = await refreshNpcs(payload, data.npcs, {
    log,
    now,
    fetchRender: options.fetchRender,
  })

  log('Guardando los días del Almanax…')
  const almanax = await refreshAlmanax(payload, data.almanax ?? [], write)

  // Después de los PNJ: el representante por defecto de un metalogro es quien da la primera
  // misión. Los que ya existen son de Torre y no se tocan.
  const newPages = await ensureAchievementPages(payload, { log })

  log('Importando los iconos de los objetos y las imágenes de los monstruos…')
  const images = await refreshGameImages(payload, {
    ...(await gameImageTargets(payload)),
    fetchImages,
    log,
  })

  // Al final: casi todos son de objetos y monstruos que ya tienen el suyo.
  const checklistIcons = await refreshChecklistIcons(payload, { fetchImages, log })

  const total = (count: keyof GameDataSummary['images']) =>
    [achievements.icons, npcs.renders, images, checklistIcons].reduce(
      (sum, counts) => sum + counts[count],
      0,
    )
  return {
    version: data.version,
    lost,
    collections: {
      quests: quests.quests,
      items: quests.items,
      monsters: quests.monsters,
      dungeons: quests.dungeons,
      subareas,
      'achievement-categories': achievements.categories,
      achievements: achievements.achievements,
      npcs: npcs.npcs,
      'almanax-days': almanax.counts,
    },
    images: {
      imported: total('imported'),
      reused: total('reused'),
      failed: total('failed'),
    },
    newPages,
    missing: {
      prerequisites: quests.missingPrerequisites,
      items: quests.missingItems + achievements.missingItems + almanax.missingItems,
      monsters: quests.missingMonsters,
      bosses: quests.missingBosses,
      quests: achievements.missingQuests,
    },
  }
}

/**
 * Filas que no se pudieron guardar, en todas las colecciones, más los metalogros y páginas
 * de logro que no se pudieron crear. Una imagen que falta no cuenta.
 */
export function rowFailures(summary: GameDataSummary): number {
  return GAME_DATA_COLLECTIONS.reduce(
    (total, collection) => total + summary.collections[collection].failed,
    summary.newPages.failed,
  )
}

// El nombre de cada colección y la terminación que concuerda con él: misiones creadas,
// objetos creados.
const LABELS: Record<GameDataCollection, [string, 'as' | 'os']> = {
  quests: ['Misiones', 'as'],
  items: ['Objetos', 'os'],
  monsters: ['Monstruos', 'os'],
  dungeons: ['Mazmorras', 'as'],
  subareas: ['Subzonas', 'as'],
  'achievement-categories': ['Categorías de logros', 'as'],
  achievements: ['Logros', 'os'],
  npcs: ['PNJ', 'os'],
  'almanax-days': ['Días del Almanax', 'os'],
}

/** El resumen para el registro y el panel: una línea por colección y lo demás al final. */
export function summaryLines(summary: GameDataSummary): string[] {
  const lines = GAME_DATA_COLLECTIONS.map((collection) => {
    const [label, ending] = LABELS[collection]
    const { created, updated, unchanged, failed } = summary.collections[collection]
    return (
      `${label}: ${created} cread${ending}, ${updated} actualizad${ending}, ` +
      `${unchanged} sin cambios, ${failed} fallid${ending}.`
    )
  })
  const { images, newPages, missing, version } = summary
  if (version) lines.unshift(`Datos de la versión ${version} del juego.`)
  lines.push(
    `Imágenes: ${images.imported} importadas, ${images.reused} recuperadas de Media y ` +
      `${images.failed} sin imagen.`,
    `Nuevos en el panel, en preparación: ${newPages.groups} metalogros y ${newPages.pages} ` +
      `páginas de logro` +
      (newPages.failed > 0 ? `; ${newPages.failed} no se pudieron crear.` : '.'),
    `Referencias omitidas: ${missing.prerequisites} prerrequisitos, ${missing.items} objetos, ` +
      `${missing.monsters} monstruos, ${missing.quests} misiones y ${missing.bosses} jefes ` +
      `que no existen.`,
  )
  return lines
}
