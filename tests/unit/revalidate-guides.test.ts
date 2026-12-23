import { afterEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  revalidateTag,
}))
const scheduleCdnPurge = vi.hoisted(() => vi.fn())
vi.mock('@/lib/site/cdn-purge', () => ({ scheduleCdnPurge }))

import { AchievementGroups } from '@/collections/AchievementGroups'
import { AchievementPages } from '@/collections/AchievementPages'
import { Checklists } from '@/collections/Checklists'
import { DofusGuides } from '@/collections/DofusGuides'
import { Media } from '@/collections/Media'
import { Pages } from '@/collections/Pages'
import { QuestGuides } from '@/collections/QuestGuides'
import {
  achievementGroupsRevalidation,
  achievementPagesRevalidation,
  checklistsRevalidation,
  dofusGuidesRevalidation,
  pagesRevalidation,
  questGuidesRevalidation,
  revalidateGuidePages,
} from '@/collections/revalidate-guides'
import { ACHIEVEMENT_PAGES_TAG } from '@/lib/achievements/cache'
import { CHECKLIST_POSTER_TAG, CHECKLISTS_TAG } from '@/lib/checklists/cache'
import { DOFUS_GUIDES_TAG } from '@/lib/dofus-guides/cache'
import { GUIDE_PAGES_TAG } from '@/lib/guides/cache'
import { PAGES_TAG } from '@/lib/pages/cache'
import { dataTag, docTag, SITEMAP_TAG } from '@/lib/site/doc-tag'

afterEach(() => {
  revalidateTag.mockReset()
  scheduleCdnPurge.mockReset()
})

describe('el vaciado de la CDN', () => {
  it('caducar una etiqueta programa un vaciado del HTML de la CDN', () => {
    revalidateGuidePages()
    expect(scheduleCdnPurge).toHaveBeenCalled()
  })

  it('fuera de una petición de Next (la importación, los scripts) no programa nada', () => {
    revalidateTag.mockImplementation(() => {
      throw new Error('Invariant: static generation store missing in revalidateTag')
    })
    revalidateGuidePages()
    expect(scheduleCdnPurge).not.toHaveBeenCalled()
  })
})

describe('revalidateGuidePages', () => {
  it('marca caducadas las guías en caché: la siguiente visita ya lee lo publicado', () => {
    revalidateGuidePages()
    expect(revalidateTag).toHaveBeenCalledWith(GUIDE_PAGES_TAG, { expire: 0 })
    expect(revalidateTag).toHaveBeenCalledWith(dataTag('quest-guides'), { expire: 0 })
  })

  it('fuera de Next (importación, scripts, pruebas) no falla: no hay caché que tocar', async () => {
    const actual = await vi.importActual<typeof import('next/cache')>('next/cache')
    revalidateTag.mockImplementation(actual.revalidateTag)
    expect(() => revalidateGuidePages()).not.toThrow()
  })

  it('cualquier otro error sí sale', () => {
    revalidateTag.mockImplementation(() => {
      throw new Error('otra cosa')
    })
    expect(() => revalidateGuidePages()).toThrow('otra cosa')
  })
})

type Revalidation = typeof questGuidesRevalidation

const row = (fields: Record<string, unknown> = {}) => ({
  id: 1,
  _status: 'published',
  slug: 'la-pagina',
  title: 'La página',
  ...fields,
})

// Lo que devuelve la búsqueda de quién enseña un documento (payload.find), por colección. Las
// consultas de verdad se prueban contra Postgres (tests/integration/cache-dependents.test.ts).
const FOUND: Record<string, object[]> = {
  quests: [{ id: 50, achievement: { dofusId: 9, position: 2 } }],
  'quest-guides': [{ slug: 'otra-guia' }],
  'achievement-pages': [{ slug: 'el-logro', quests: [{ quests: [7] }] }],
}

const fakeReq = (
  rows: unknown[],
  find = vi.fn(async ({ collection }) => ({ docs: FOUND[collection] ?? [] })),
) => {
  const findOne = vi.fn()
  for (const value of rows) findOne.mockResolvedValueOnce(value)
  return { payload: { db: { findOne }, find, logger: { error: vi.fn() } }, context: {} }
}

const tags = () => revalidateTag.mock.calls.map(([tag]) => tag as string)

/** Las etiquetas que caduca un guardado cuya fila publicada pasa de `before` a `after`. */
async function expiredBy(
  revalidation: Revalidation,
  before: object | null,
  after: object,
  req = fakeReq(before ? [before, after] : [after]),
) {
  revalidateTag.mockReset()
  const operation = before ? 'update' : 'create'
  const doc = { id: 1 }
  await revalidation.beforeChange({ data: {}, operation, originalDoc: doc, req } as never)
  expect(await revalidation.afterChange({ doc, operation, req } as never)).toEqual(doc)
  return tags()
}

async function expiredByDelete(revalidation: Revalidation, doc: object) {
  revalidateTag.mockReset()
  expect(await revalidation.afterDelete({ doc, req: fakeReq([]) } as never)).toEqual(doc)
  return tags()
}

/** Las etiquetas de las listas (las colecciones) y de los datos de todas las páginas. */
const EVERYTHING = [
  GUIDE_PAGES_TAG,
  dataTag('quest-guides'),
  ACHIEVEMENT_PAGES_TAG,
  dataTag('achievement-pages'),
  DOFUS_GUIDES_TAG,
  dataTag('dofus-guides'),
  CHECKLISTS_TAG,
  dataTag('checklists'),
  PAGES_TAG,
  dataTag('pages'),
]

const sorted = (values: string[]) => [...new Set(values)].sort()

describe('hooks de revalidación', () => {
  it.each([
    ['quest-guides', QuestGuides, questGuidesRevalidation],
    ['achievement-pages', AchievementPages, achievementPagesRevalidation],
    ['achievement-groups', AchievementGroups, achievementGroupsRevalidation],
    ['dofus-guides', DofusGuides, dofusGuidesRevalidation],
    ['checklists', Checklists, checklistsRevalidation],
    ['pages', Pages, pagesRevalidation],
  ])('%s lleva los tres hooks de lo publicado', (_, collection, revalidation) => {
    expect(collection.hooks?.beforeChange).toContain(revalidation.beforeChange)
    expect(collection.hooks?.afterChange).toContain(revalidation.afterChange)
    expect(collection.hooks?.afterDelete).toEqual([revalidation.afterDelete])
  })

  it.each([
    ['quest-guides', questGuidesRevalidation],
    ['achievement-pages', achievementPagesRevalidation],
    ['achievement-groups', achievementGroupsRevalidation],
    ['dofus-guides', dofusGuidesRevalidation],
    ['checklists', checklistsRevalidation],
    ['pages', pagesRevalidation],
  ])('%s: guardar un borrador no caduca nada', async (_, revalidation) => {
    expect(await expiredBy(revalidation, row(), row())).toEqual([])
    expect(await expiredBy(revalidation, null, row({ _status: 'draft' }))).toEqual([])
  })

  it.each([
    ['quest-guides', questGuidesRevalidation],
    ['achievement-pages', achievementPagesRevalidation],
    ['achievement-groups', achievementGroupsRevalidation],
  ])('%s: borrar un borrador no caduca nada', async (_, revalidation) => {
    expect(await expiredByDelete(revalidation, row({ _status: 'draft' }))).toEqual([])
  })
})

describe('guías de misión', () => {
  const guide = (fields: Record<string, unknown> = {}) => row({ quest: 7, ...fields })
  // Lo que caduca siempre un cambio que leen otras páginas: la suya, las que la enseñan, los
  // datos de las guías de Dofus y de las checklists (pocas, leen mucho) y el sitemap.
  const SHOWN = [
    docTag('quest-guides', 'la-pagina'),
    docTag('quest-guides', 'otra-guia'),
    docTag('achievement-pages', 'el-logro'),
    dataTag('dofus-guides'),
    dataTag('checklists'),
    SITEMAP_TAG,
  ]
  const LISTS = [GUIDE_PAGES_TAG, ACHIEVEMENT_PAGES_TAG, DOFUS_GUIDES_TAG]

  it('cambiar su título, su nivel, publicarla o borrarla caduca quien la enseña y las listas', async () => {
    for (const expired of [
      await expiredBy(questGuidesRevalidation, guide({ _status: 'draft' }), guide()),
      await expiredBy(questGuidesRevalidation, guide(), guide({ title: 'Otra' })),
      await expiredBy(questGuidesRevalidation, guide(), guide({ summary: { level: 20 } })),
      await expiredByDelete(questGuidesRevalidation, guide()),
    ]) {
      expect(sorted(expired)).toEqual(sorted([...SHOWN, ...LISTS]))
    }
  })

  it('no vuelve a leer los datos de las demás guías ni de las páginas sueltas', async () => {
    const expired = await expiredBy(questGuidesRevalidation, guide(), guide({ title: 'Otra' }))
    expect(expired).not.toContain(dataTag('quest-guides'))
    expect(expired).not.toContain(dataTag('achievement-pages'))
    expect(expired).not.toContain(PAGES_TAG)
  })

  it('cambiar su slug caduca la página de los dos slugs', async () => {
    const expired = await expiredBy(questGuidesRevalidation, guide(), guide({ slug: 'nueva' }))
    expect(expired).toEqual(
      expect.arrayContaining([
        docTag('quest-guides', 'la-pagina'),
        docTag('quest-guides', 'nueva'),
      ]),
    )
  })

  it('busca quién la enseña por sus misiones de antes y de después', async () => {
    const req = fakeReq([guide(), guide({ quest: 8 })])
    await expiredBy(questGuidesRevalidation, guide(), guide({ quest: 8 }), req)
    expect(req.payload.find).toHaveBeenCalledWith(
      expect.objectContaining({ collection: 'quests', where: { prerequisites: { in: [7, 8] } } }),
    )
    // Fuera de la transacción del guardado: una consulta que falla dentro la abortaría.
    for (const [args] of req.payload.find.mock.calls) expect(args).not.toHaveProperty('req')
  })

  it('cambiar solo su cuerpo o sus recompensas caduca solo su página y el sitemap', async () => {
    for (const after of [
      guide({ body: 'otro', summary: { rewards: 'unas', level: 10 } }),
      guide({ body: 'texto', summary: { rewards: 'otras', level: 10 } }),
    ]) {
      const before = guide({ body: 'texto', summary: { rewards: 'unas', level: 10 } })
      expect(await expiredBy(questGuidesRevalidation, before, after)).toEqual([
        docTag('quest-guides', 'la-pagina'),
        SITEMAP_TAG,
      ])
    }
  })

  it('cambiar la primera imagen de su cuerpo caduca la guía anterior, no las listas', async () => {
    const image = (id: number) => ({ blockType: 'image', image: id })
    const text = (words: string) => ({
      blockType: 'richText',
      content: { root: { children: [{ type: 'paragraph', text: words }] } },
    })
    const step = (...body: object[]) => ({ blockType: 'step', body })
    const withBody = (...body: object[]) => guide({ body })
    // El texto cambia y la primera imagen sigue: solo su página.
    expect(
      await expiredBy(
        questGuidesRevalidation,
        withBody(step(text('a'), image(7)), image(8)),
        withBody(step(text('b'), image(7)), image(9)),
      ),
    ).toEqual([docTag('quest-guides', 'la-pagina'), SITEMAP_TAG])
    // Otra primera imagen, también la subida dentro de un texto de un paso: la tarjeta
    // «Siguiente misión» de la guía anterior.
    const upload = (id: number) => ({
      blockType: 'richText',
      content: { root: { children: [{ type: 'upload', value: id }] } },
    })
    for (const after of [withBody(step(image(5)), image(8)), withBody(step(upload(5)), image(7))]) {
      const expired = await expiredBy(
        questGuidesRevalidation,
        withBody(step(text('a'), image(7))),
        after,
      )
      expect(sorted(expired)).toEqual(sorted(SHOWN))
    }
  })

  it('si la búsqueda falla, caduca todo lo que enseña guías, como antes', async () => {
    const req = fakeReq(
      [guide(), guide({ title: 'Otra' })],
      vi.fn(async () => {
        throw new Error('sin base de datos')
      }),
    )
    expect(
      sorted(await expiredBy(questGuidesRevalidation, guide(), guide({ title: 'Otra' }), req)),
    ).toEqual(sorted(EVERYTHING))
  })

  it('un archivo nuevo no caduca nada; cambiarlo o borrarlo caduca todo: sale en todas', async () => {
    const [afterChange] = Media.hooks?.afterChange ?? []
    const [afterDelete] = Media.hooks?.afterDelete ?? []
    revalidateTag.mockReset()
    await afterChange({ doc: { id: 1 }, operation: 'create' } as never)
    expect(revalidateTag).not.toHaveBeenCalled()
    await afterChange({ doc: { id: 1 }, operation: 'update' } as never)
    expect(sorted(tags())).toEqual(sorted(EVERYTHING))
    revalidateTag.mockReset()
    await afterDelete({ doc: { id: 1 } } as never)
    expect(sorted(tags())).toEqual(sorted(EVERYTHING))
  })
})

describe('páginas de logro', () => {
  const page = (fields: Record<string, unknown> = {}) =>
    row({ group: 3, quests: [{ quests: [7] }], ...fields })
  const SHOWN = [
    docTag('achievement-pages', 'la-pagina'),
    docTag('achievement-pages', 'el-logro'),
    docTag('quest-guides', 'otra-guia'),
    dataTag('dofus-guides'),
    dataTag('checklists'),
    SITEMAP_TAG,
  ]
  const LISTS = [ACHIEVEMENT_PAGES_TAG, GUIDE_PAGES_TAG, DOFUS_GUIDES_TAG]

  it('cambiar solo su texto o sus recompensas caduca solo su página', async () => {
    for (const after of [page({ intro: 'otra' }), page({ rewards: 'x' })]) {
      expect(await expiredBy(achievementPagesRevalidation, page(), after)).toEqual([
        docTag('achievement-pages', 'la-pagina'),
        SITEMAP_TAG,
      ])
    }
  })

  it('cambiar su nombre, sus misiones, sus vías, publicarla o borrarla caduca quien la enseña y las listas', async () => {
    for (const expired of [
      await expiredBy(achievementPagesRevalidation, page(), page({ name: 'Otro' })),
      await expiredBy(achievementPagesRevalidation, page(), page({ quests: [{ quests: [8] }] })),
      // Sus vías reparten las filas que lleva el índice de metalogros.
      await expiredBy(achievementPagesRevalidation, page(), page({ paths: [{ name: 'Traidor' }] })),
      await expiredBy(achievementPagesRevalidation, page({ _status: 'draft' }), page()),
      await expiredByDelete(achievementPagesRevalidation, page()),
    ]) {
      expect(sorted(expired)).toEqual(sorted([...SHOWN, ...LISTS]))
    }
  })

  it('un campo que no leen las listas caduca quien la enseña, sin las listas', async () => {
    // Sus puntos salen en las guías de Dofus: no son solo suyos.
    for (const after of [page({ nuevo: 1 }), page({ points: 20 })]) {
      expect(sorted(await expiredBy(achievementPagesRevalidation, page(), after))).toEqual(
        sorted(SHOWN),
      )
    }
  })
})

describe('metalogros', () => {
  it('cambiar su nombre caduca sus páginas de logro, las guías de sus misiones y las listas', async () => {
    expect(
      sorted(await expiredBy(achievementGroupsRevalidation, row(), row({ name: 'Otro' }))),
    ).toEqual(
      sorted([
        docTag('achievement-pages', 'el-logro'),
        docTag('quest-guides', 'otra-guia'),
        ACHIEVEMENT_PAGES_TAG,
        GUIDE_PAGES_TAG,
        SITEMAP_TAG,
      ]),
    )
  })

  it('cambiar otro campo solo caduca las listas: sus páginas solo leen el nombre y el slug', async () => {
    const req = fakeReq([row(), row({ description: 'otra' })])
    expect(
      sorted(
        await expiredBy(achievementGroupsRevalidation, row(), row({ description: 'otra' }), req),
      ),
    ).toEqual(sorted([ACHIEVEMENT_PAGES_TAG, GUIDE_PAGES_TAG, SITEMAP_TAG]))
    expect(req.payload.find).not.toHaveBeenCalled()
  })
})

describe('guías de Dofus', () => {
  it('cambiar lo que leen las listas caduca las guías de Dofus y las checklists', async () => {
    for (const expired of [
      await expiredBy(dofusGuidesRevalidation, row(), row({ name: 'Otro' })),
      await expiredByDelete(dofusGuidesRevalidation, row()),
    ]) {
      expect(sorted(expired)).toEqual(
        sorted([
          dataTag('dofus-guides'),
          dataTag('checklists'),
          SITEMAP_TAG,
          DOFUS_GUIDES_TAG,
          CHECKLISTS_TAG,
        ]),
      )
    }
  })

  it('cambiar solo su texto caduca solo su página y el sitemap', async () => {
    expect(await expiredBy(dofusGuidesRevalidation, row(), row({ intro: 'otra' }))).toEqual([
      docTag('dofus-guides', 'la-pagina'),
      SITEMAP_TAG,
    ])
  })
})

describe('checklists', () => {
  it('cambiar lo que leen las listas caduca las checklists y las guías de Dofus', async () => {
    expect(CHECKLISTS_TAG).toBe('checklists')
    for (const expired of [
      await expiredBy(checklistsRevalidation, row(), row({ name: 'Otra' })),
      await expiredByDelete(checklistsRevalidation, row()),
    ]) {
      // La guía de su Dofus enlaza la checklist publicada en la web: cambia con ella.
      expect(sorted(expired)).toEqual(
        sorted([
          dataTag('checklists'),
          dataTag('dofus-guides'),
          CHECKLIST_POSTER_TAG,
          SITEMAP_TAG,
          CHECKLISTS_TAG,
        ]),
      )
    }
  })

  it('cambiar solo sus pasos caduca su página, el sitemap y el porcentaje de los carteles', async () => {
    expect(await expiredBy(checklistsRevalidation, row(), row({ steps: [] }))).toEqual([
      docTag('checklists', 'la-pagina'),
      SITEMAP_TAG,
      CHECKLIST_POSTER_TAG,
    ])
  })

  // Las checklists con «Almas para el Ocre» leen de la del Ocre qué almas pide y cuáles ocultó
  // Torre (readCaptures): se quedaban viejas hasta un día.
  it.each([
    ['las almas que Torre ocultó', { soulOverrides: [{ monster: 3, hidden: true }] }],
    ['la misión de las almas', { soulsQuest: 9 }],
    ['si es una checklist de almas', { kind: 'souls' }],
  ])(
    'cambiar %s caduca los datos de todas, sin las listas ni las guías de Dofus',
    async (...args) => {
      const [, fields] = args
      const read = [dataTag('checklists'), SITEMAP_TAG, CHECKLIST_POSTER_TAG]
      expect(sorted(await expiredBy(checklistsRevalidation, row(), row(fields)))).toEqual(
        sorted(read),
      )
      // Junto con sus pasos, que solo enseña su página, lo mismo.
      expect(
        sorted(await expiredBy(checklistsRevalidation, row(), row({ ...fields, steps: [] }))),
      ).toEqual(sorted(read))
    },
  )
})

describe('pages', () => {
  it('cambiar su título caduca su página, los datos de las páginas y la lista', async () => {
    expect(PAGES_TAG).toBe('pages')
    const shown = [docTag('pages', 'la-pagina'), dataTag('pages'), SITEMAP_TAG, PAGES_TAG]
    expect(sorted(await expiredBy(pagesRevalidation, row(), row({ title: 'Otra' })))).toEqual(
      sorted(shown),
    )
    expect(sorted(await expiredByDelete(pagesRevalidation, row()))).toEqual(sorted(shown))
  })

  it('cambiar solo su cuerpo caduca solo su página y el sitemap', async () => {
    expect(await expiredBy(pagesRevalidation, row(), row({ body: 'otro' }))).toEqual([
      docTag('pages', 'la-pagina'),
      SITEMAP_TAG,
    ])
  })
})
