import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'
import { cache } from 'react'

import { dungeonPicks, guideQuestIds } from '@/lib/achievements/page'
import { findGuideAchievement, readNoteItems, readSharedQuests } from '@/lib/achievements/queries'
import { readDungeonBosses } from '@/lib/guides/dungeon-bosses'
import { GUIDE_PAGES_REVALIDATE } from '@/lib/guides/cache'
import { warnNearCacheLimit } from '@/lib/site/cache-size'
import { dataTag, docTag } from '@/lib/site/doc-tag'
import {
  guideAchievement,
  guideDungeonNotes,
  guideNoteNames,
  prerequisiteQuestIds,
  questGiverId,
} from '@/lib/guides/page'
import {
  findGuideBySlug,
  findNextQuest,
  findPublishedGuideLinks,
  findQuestGiver,
  type FindGuideOptions,
} from '@/lib/guides/queries'
import { readZoneBackground } from '@/lib/zones/read'

export async function readGuide(slug: string, options: FindGuideOptions = {}) {
  const payload = await getPayload({ config })
  const guide = await findGuideBySlug(payload, slug, options)
  if (!guide) return null
  const quest = typeof guide.quest === 'object' && guide.quest ? guide.quest : null
  const questId = quest?.id ?? null
  const [links, giver, next, achievement, dungeonBosses, zoneBackground, noteItems, shared] =
    await Promise.all([
      findPublishedGuideLinks(payload, prerequisiteQuestIds(guide)),
      findQuestGiver(payload, questGiverId(guide)),
      findNextQuest(payload, guideAchievement(guide)),
      // Su página de logro: las migas y «Misión 2 de 3».
      findGuideAchievement(payload, questId),
      // El jefe de cada nota de mazmorra: la mazmorra que Torre eligió en esta guía y, si no,
      // la que casa por nombre, como en la página de logro.
      readDungeonBosses(payload, guideDungeonNotes(guide), {
        picks: dungeonPicks([{ needs: guide.summary?.needs ?? null }]),
      }),
      // El fondo de zona: el propio de la guía o el de la subzona de su misión.
      readZoneBackground(payload, { override: guide.background, quest: guide.quest }),
      // Los objetos del juego que nombran sus notas de Necesitarás: salen con su icono.
      readNoteItems(payload, guideNoteNames(guide)),
      // Las misiones que el juego pide junto con la suya y que explica esta sola guía.
      readSharedQuests(payload, questId === null ? [] : [questId]),
    ])
  const marks = quest?.dofusId == null ? null : guideQuestIds(quest.dofusId, shared)
  // unstable_cache guarda JSON: los jefes y los objetos de las notas van como pares y se
  // vuelven a juntar al pintar.
  return {
    guide,
    links,
    giver,
    next,
    achievement,
    dungeonBosses: [...dungeonBosses],
    noteItems: [...noteItems],
    zoneBackground,
    ...(marks?.allQuests && { sharedQuests: marks.questIds }),
  }
}

// Lo publicado se guarda en caché con la etiqueta de la propia guía y la de los datos de todas
// (src/lib/site/doc-tag.ts): los hooks del panel caducan la suya y las de quien la enseña.
const readPublishedGuide = (slug: string) =>
  unstable_cache(
    async () =>
      warnNearCacheLimit(
        {
          area: 'guias',
          slug,
          label: `La guía ${slug}`,
          trimIn: 'src/lib/guides/queries.ts',
        },
        await readGuide(slug),
      ),
    ['guide-page', slug],
    {
      tags: [docTag('quest-guides', slug), dataTag('quest-guides')],
      revalidate: GUIDE_PAGES_REVALIDATE,
    },
  )()

/**
 * La guía publicada de la página, una vez por petición (la piden la página y sus metadatos).
 * Nunca lee la petición: la página se genera una vez y la CDN la guarda. El borrador sale de
 * su propia ruta (vista-previa/[slug]/preview-data.ts).
 */
export const loadGuidePage = cache(async (slug: string) => {
  const page = await readPublishedGuide(slug)
  return page && { ...page, preview: false }
})
