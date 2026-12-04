// Lo que guarda la caché de la página de una checklist (published.ts): lo que lee de Payload,
// con la misma forma, pero sin lo que la página no pinta. Next no guarda una entrada de
// unstable_cache de más de 2 MB (la deja pasar y sigue sirviendo la vieja), y la progresión del
// 1 al 200 llegaba a 2,9 MB, casi todo documentos de Media enteros repetidos en cada objeto,
// jefe, banner y PNJ. Código puro: se prueba con datos sueltos
// (tests/unit/checklist-compact.test.ts).
//
// - Media: solo lo que leen mediaImageAsset y el texto alternativo (src/lib/media/image-asset.ts),
//   y de sus tamaños solo los que tienen archivo.
// - Una corrección de Torre vacía no corrige nada (src/lib/game-data/correction.ts): se quita.
// - importSnapshot es de la importación, no de la página.
// - De las misiones donde para un «Detente aquí», solo el tipo y el texto de sus objetivos.
// - Las misiones de una fila de Necesitarás, solo por su ID: la página no las pinta.
// - Los iconos de los logros que citan los prerrequisitos: Media recortado, como el resto.
import type { Checklist, Quest } from '@/payload-types'

import type { ChecklistData } from './page'
import { relationId } from './relations'

type ReadData = Omit<ChecklistData, 'siteUrl'>

type Size = { url?: string | null; width?: number | null; height?: number | null }

/** Un documento de Media poblado: los únicos con nombre de archivo y tipo MIME. */
const isMedia = (value: object): value is Record<string, unknown> =>
  'filename' in value && 'mimeType' in value && 'url' in value

function compactMedia(media: Record<string, unknown>) {
  const sizes = Object.entries((media.sizes ?? {}) as Record<string, Size | null>).flatMap(
    ([name, size]) =>
      size?.url ? [[name, { url: size.url, width: size.width, height: size.height }] as const] : [],
  )
  return {
    id: media.id,
    alt: media.alt,
    url: media.url,
    width: media.width,
    height: media.height,
    sizes: Object.fromEntries(sizes),
  }
}

const isEmptyCorrection = (value: unknown) =>
  Boolean(value) &&
  typeof value === 'object' &&
  Object.values(value as object).every((field) => field === null || field === undefined)

/** El valor con cada documento de Media recortado y sin las correcciones vacías. */
function compactValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(compactValue)
  if (!value || typeof value !== 'object') return value
  if (isMedia(value)) return compactMedia(value)
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, field]) =>
      key === 'correction' && isEmptyCorrection(field) ? [] : [[key, compactValue(field)]],
    ),
  )
}

type Need = { quests?: unknown[] | null }

const needQuestIds = <T extends Need>(needs: T[] | null | undefined) =>
  needs?.map((need) => (need.quests ? { ...need, quests: need.quests.map(relationId) } : need))

function compactChecklist(checklist: Checklist): Checklist {
  const { importSnapshot: _snapshot, ...rest } = checklist
  const lighter = {
    ...rest,
    ...(rest.steps && {
      steps: rest.steps.map((step) => ({ ...step, needs: needQuestIds(step.needs) })),
    }),
    ...(rest.prerequisites && {
      prerequisites: { ...rest.prerequisites, needs: needQuestIds(rest.prerequisites.needs) },
    }),
  }
  return compactValue(lighter) as Checklist
}

type Stages = NonNullable<Quest['stages']>

function compactStops(stopQuests: ReadData['stopQuests']): ReadData['stopQuests'] {
  return Object.fromEntries(
    Object.entries(stopQuests).map(([id, { stages }]) => [
      id,
      {
        stages: (stages ?? []).map((stage) => ({
          objectives: (stage.objectives ?? []).map(({ kind, text }) => ({ kind, text })),
        })) as Stages,
      },
    ]),
  )
}

/** Lo leído para la página de una checklist, con lo que pinta y nada más. */
export function compactChecklistData<T extends ReadData>(data: T): T {
  return {
    ...data,
    checklist: compactChecklist(data.checklist),
    stopQuests: compactStops(data.stopQuests),
    ...(data.souls && { souls: compactValue(data.souls) as T['souls'] }),
    ...(data.achievementIcons && {
      achievementIcons: compactValue(data.achievementIcons) as T['achievementIcons'],
    }),
  }
}
