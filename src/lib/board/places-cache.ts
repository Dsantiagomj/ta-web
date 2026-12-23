// Los destinos y los sitios del tablero, leídos de Payload como los ve un visitante: solo lo
// publicado, con lo que Torre corrigió y sin lo que ocultó. Una lectura para todos, en caché.
import { unstable_cache } from 'next/cache'
import type { Payload } from 'payload'

import { CHECKLIST_POSTER_TAG, CHECKLISTS_REVALIDATE, CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { shown } from '@/lib/checklists/relations'
import { corrected, hiddenByTorre } from '@/lib/game-data/correction'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { warnNearCacheLimit } from '@/lib/site/cache-size'
import { dataTag } from '@/lib/site/doc-tag'
import type { ImageAsset } from '@/components/ui/types'
import type { Media, Monster } from '@/payload-types'

import { buildPlaces, type BoardPlaces, type PlacesSource } from './places'

const visitor = { depth: 1, draft: false, pagination: false, overrideAccess: false } as const

/** Sin el original, que solo usa el visor y pesa en el JSON. */
function small(media: unknown): ImageAsset | undefined {
  const asset = mediaImageAsset(media && typeof media === 'object' ? (media as Media) : null)
  if (!asset) return undefined
  const { original: _original, ...rest } = asset
  return rest
}

export async function readPlacesSource(payload: Payload): Promise<PlacesSource> {
  const [checklists, guides, dungeons] = await Promise.all([
    payload.find({
      ...visitor,
      collection: 'checklists',
      // La de almas no va por pasos, y una En preparación lleva a la web antigua.
      where: { state: { equals: 'published' }, kind: { not_equals: 'souls' } },
      select: {
        slug: true,
        name: true,
        steps: {
          stepId: true,
          bosses: true,
          segments: { text: true },
          quests: { quest: true, label: true, alternatives: true },
        },
      },
      populate: {
        quests: { dofusId: true, name: true, levelMin: true, correction: true },
        monsters: {},
      },
    }),
    payload.find({
      ...visitor,
      collection: 'quest-guides',
      select: { slug: true, title: true, quest: true, summary: { needs: true } },
      populate: {
        quests: { dofusId: true, name: true, levelMin: true, correction: true },
        dungeons: {},
        items: {},
      },
    }),
    payload.find({
      ...visitor,
      collection: 'dungeons',
      depth: 2,
      select: { dofusId: true, name: true, level: true, bosses: true, correction: true },
      populate: { monsters: { name: true, image: true, correction: true } },
    }),
  ])
  return {
    checklists: checklists.docs as PlacesSource['checklists'],
    guides: guides.docs as PlacesSource['guides'],
    dungeons: dungeons.docs.flatMap((raw) => {
      if (hiddenByTorre(raw)) return []
      const doc = corrected(raw)
      // La imagen que Torre subió para la mazmorra gana a la de sus jefes.
      const uploaded = small(doc.correction?.image)
      return [
        {
          id: doc.id,
          dofusId: doc.dofusId,
          name: doc.name,
          level: doc.level ?? null,
          bosses: (doc.bosses ?? []).flatMap((relation) => {
            const boss = shown(relation as number | Monster)
            if (!boss) return []
            const image = uploaded ?? small(boss.image)
            return [{ id: boss.id, name: boss.name, ...(image && { image }) }]
          }),
        },
      ]
    }),
  }
}

/**
 * Los sitios del tablero, en la caché de datos con las etiquetas que caducan al guardar una
 * checklist, una guía de misión o un dato del juego (src/collections/revalidate-guides.ts).
 */
export const readPlaces: () => Promise<BoardPlaces> = unstable_cache(
  async () => {
    const [{ getPayload }, { default: config }] = await Promise.all([
      import('payload'),
      import('@payload-config'),
    ])
    return warnNearCacheLimit(
      {
        area: 'tablero',
        slug: 'sitios',
        label: 'La lista de sitios del tablero',
        trimIn: 'src/lib/board/places-cache.ts',
      },
      buildPlaces(await readPlacesSource(await getPayload({ config }))),
    )
  },
  ['board-places'],
  {
    tags: [CHECKLISTS_TAG, CHECKLIST_POSTER_TAG, dataTag('checklists')],
    revalidate: CHECKLISTS_REVALIDATE,
  },
)
