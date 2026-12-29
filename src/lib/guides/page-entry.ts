// Lo que guarda la caché de la página de una guía (published.ts): lo que lee de Payload, con la
// misma forma, pero sin lo que la página no pinta (page.ts). Next no guarda una entrada de más de
// 2 MB y la recalcula en cada petición (src/lib/site/cache-size.ts). Código puro: se prueba con
// datos sueltos (tests/unit/guide-page-entry.test.tsx).
//
// - Media recortado y sin correcciones vacías, como toda lectura en caché
//   (src/lib/site/compact-value.ts).
// - De la misión, ni lo que pide el juego (Necesitarás sale del resumen de la guía) ni sus etapas;
//   de sus misiones previas, solo lo que lleva el enlace.
// - De la siguiente misión, lo de su tarjeta: de su guía, solo la primera captura.
// - Los documentos que enlazan los textos ya llegan recortados (src/lib/site/linked-pages.ts).
import { mediaImageAsset } from '@/lib/media/image-asset'
import { compactValue } from '@/lib/site/compact-value'
import type { Media, Quest, QuestGuide } from '@/payload-types'

import { type BodyBlockDoc, firstBodyImage } from './page'
import type { NextQuest } from './queries'

const questLink = ({ id, dofusId, name }: Quest) => ({ id, dofusId, name }) as Quest

function compactQuest(quest: Quest): Quest {
  const { needs: _needs, stages: _stages, prerequisites, ...rest } = quest
  return {
    ...rest,
    ...(prerequisites && {
      prerequisites: prerequisites.map((previous) =>
        typeof previous === 'object' && previous ? questLink(previous) : previous,
      ),
    }),
  }
}

/** La misma captura que elige la tarjeta (nextQuestCard, ./page.ts). */
function firstShot(guide: QuestGuide): Media | undefined {
  return firstBodyImage(guide.body as BodyBlockDoc[] | null | undefined, (media) =>
    mediaImageAsset(media as Media | number) ? (media as Media) : undefined,
  )
}

function compactNextGuide(guide: QuestGuide): QuestGuide {
  const shot = firstShot(guide)
  return {
    id: guide.id,
    title: guide.title,
    slug: guide.slug,
    summary: { level: guide.summary?.level },
    body: shot ? [{ blockType: 'image', image: shot }] : [],
  } as QuestGuide
}

function compactNext({ quest, guide, giver, scene }: NextQuest): NextQuest {
  const { id, dofusId, name, levelMin, correction, startPositions } = quest
  return {
    quest: { id, dofusId, name, levelMin, correction, startPositions } as Quest,
    guide: guide && compactNextGuide(guide),
    giver,
    scene,
  }
}

/** Lo leído para la página de una guía, con lo que pinta y nada más. */
export function compactGuidePage<T extends { guide: QuestGuide; next: NextQuest | null }>(
  page: T,
): T {
  const { guide, next } = page
  return compactValue({
    ...page,
    guide: {
      ...guide,
      ...(guide.quest && typeof guide.quest === 'object' && { quest: compactQuest(guide.quest) }),
    },
    next: next && compactNext(next),
  })
}
