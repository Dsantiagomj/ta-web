import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { GuideSections } from '@/components/game/GuideBody'
import {
  guideContent,
  guideSeo,
  guideStart,
  nextQuestCard,
  questHeaderProps,
} from '@/lib/guides/page'
import { compactGuidePage } from '@/lib/guides/page-entry'
import type { NextQuest } from '@/lib/guides/queries'
import { CACHE_ENTRY_LIMIT, cacheEntrySize } from '@/lib/site/cache-size'
import type { QuestGuide } from '@/payload-types'

// La página de una guía sale de lo que guarda unstable_cache (src/lib/guides/published.ts), y Next
// no guarda una entrada de más de 2 MB. Lo que se guarda es lo que pinta la página, ni una línea
// menos.

/** Un documento de Media como lo puebla Payload: con todos sus campos y sus ocho tamaños. */
const media = (id: number, name = `captura-${id}`) => {
  const file = (width: number, format: string) => ({
    url: `https://media.example/${name}-${width}.${format}`,
    width,
    height: width / 2,
    mimeType: `image/${format}`,
    filesize: 48213,
    filename: `${name}-${width}.${format}`,
  })
  return {
    id,
    alt: `Imagen ${name}`,
    credits: null,
    gameAsset: `prueba:${id}`,
    originalUrl: null,
    prefix: '',
    updatedAt: '2026-11-07T12:01:18.494Z',
    createdAt: '2026-11-07T12:01:17.599Z',
    thumbnailURL: null,
    ...file(1600, 'png'),
    focalX: 50,
    focalY: 50,
    sizes: Object.fromEntries(
      [480, 800, 1200, 1600].flatMap((width) =>
        ['avif', 'webp'].map((format) => [`${format}-${width}`, file(width, format)]),
      ),
    ),
  }
}

const noCorrection = { name: null, level: null, image: null, hidden: null }
const item = (id: number) => ({
  item: {
    id,
    dofusId: id,
    name: `Objeto ${id}`,
    superTypeId: 9,
    correction: noCorrection,
    image: media(10_000 + id),
  },
  quantity: 2,
})
const range = <T,>(length: number, make: (at: number) => T) =>
  Array.from({ length }, (_, i) => make(i))

/** Una misión con todo lo que guarda del juego: lo que pide, sus etapas y sus previas enteras. */
const quest = (id: number, previous: unknown[] = []) => ({
  id,
  dofusId: id + 1000,
  name: `Misión ${id}`,
  levelMin: 60,
  zone: 'Amakna',
  correction: { name: null, level: 65 },
  achievement: { dofusId: 9, name: 'Un logro', slug: 'un-logro', position: 1, total: 3 },
  startPositions: [{ npcId: 5, npcName: 'Kerubim', x: 3, y: -17, mapId: 1, subAreaId: 7 }],
  rewards: { experience: 16380, kamas: 390, items: [item(1), item(2)] },
  needs: { items: range(300, (at) => item(100 + at)), monsters: [] },
  stages: [{ dofusId: 1, objectives: range(40, (at) => ({ dofusId: at, text: 'Ve allí.' })) }],
  prerequisites: previous,
})

const paragraph = (children: unknown[]) => ({
  type: 'paragraph',
  version: 1,
  direction: null,
  format: '',
  indent: 0,
  children,
})
const richText = (children: unknown[]) => ({
  blockType: 'richText',
  content: { root: { ...paragraph(children), type: 'root' } },
})
const upload = (id: number) => ({ type: 'upload', relationTo: 'media', value: media(id) })

const guide = (id: number, shots: number) =>
  ({
    id,
    title: `Guía ${id}`,
    slug: `guia-${id}`,
    quest: quest(id, [quest(901), quest(902), 903]),
    summary: { level: 70, needs: { items: [item(50)] }, startNpc: 'Kerubim' },
    body: [
      richText([paragraph([{ type: 'text', text: 'Empieza aquí.', version: 1 }]), upload(20_001)]),
      ...range(shots, (at) => ({
        blockType: 'step',
        x: at,
        y: 2,
        body: [{ blockType: 'image', image: media(21_000 + at) }],
      })),
    ],
    updatedAt: '2026-12-01T00:00:00.000Z',
    createdAt: '2026-11-01T00:00:00.000Z',
  }) as unknown as QuestGuide

const page = () => ({
  guide: guide(1, 30),
  next: { quest: quest(2), guide: guide(2, 60) } as unknown as NextQuest,
  links: [{ questId: 901, slug: 'la-previa' }],
})

describe('compactGuidePage', () => {
  it('la página pinta lo mismo', () => {
    const [full, entry] = [page(), compactGuidePage(page())]
    const view = ({ guide, next, links }: ReturnType<typeof page>) => ({
      header: questHeaderProps(guide, links),
      body: renderToStaticMarkup(
        <GuideSections content={guideContent(guide)} start={guideStart(guide)} />,
      ),
      seo: guideSeo(guide),
      card: nextQuestCard(next.quest, next.guide),
    })
    expect(view(entry)).toEqual(view(full))
    expect(view(entry).card?.art).toBeDefined()
    expect(view(entry).body).toContain('captura-20001-1600.webp')
    expect(view(entry).body).toContain('captura-21029-1600.webp')
  })

  it('una guía larga, con una misión que pide cientos de objetos, cabe de sobra en la caché', () => {
    expect(cacheEntrySize(page())).toBeGreaterThan(CACHE_ENTRY_LIMIT / 2)
    expect(cacheEntrySize(compactGuidePage(page()))).toBeLessThan(CACHE_ENTRY_LIMIT / 10)
  })

  it('sin misión, sin siguiente o con la siguiente sin guía, igual', () => {
    const lone = { ...guide(3, 0), quest: null } as QuestGuide
    expect(compactGuidePage({ guide: lone, next: null })).toMatchObject({ next: null })
    expect(compactGuidePage({ guide: lone, next: null }).guide.quest).toBeNull()
    const next = { quest: quest(4), guide: null } as unknown as NextQuest
    expect(compactGuidePage({ guide: lone, next }).next).toMatchObject({
      quest: { name: 'Misión 4' },
      guide: null,
    })
  })

  it('la siguiente guía sin capturas no lleva ninguna', () => {
    const text = { ...guide(5, 0), body: [] } as QuestGuide
    const next = { quest: quest(5), guide: text } as unknown as NextQuest
    expect(compactGuidePage({ guide: text, next }).next?.guide?.body).toEqual([])
  })
})
