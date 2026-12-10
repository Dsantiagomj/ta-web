import { afterEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  revalidateTag,
}))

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
import { docTag, SITEMAP_TAG } from '@/lib/site/doc-tag'

afterEach(() => revalidateTag.mockReset())

describe('revalidateGuidePages', () => {
  it('marca caducadas las guías en caché: la siguiente visita ya lee lo publicado', () => {
    revalidateGuidePages()
    expect(revalidateTag).toHaveBeenCalledWith(GUIDE_PAGES_TAG, { expire: 0 })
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

/** Las etiquetas que caduca un guardado cuya fila publicada pasa de `before` a `after`. */
async function expiredBy(revalidation: Revalidation, before: object | null, after: object) {
  revalidateTag.mockReset()
  const findOne = vi.fn()
  if (before) findOne.mockResolvedValueOnce(before)
  findOne.mockResolvedValueOnce(after)
  const req = { payload: { db: { findOne } }, context: {} }
  const operation = before ? 'update' : 'create'
  const doc = { id: 1 }
  await revalidation.beforeChange({ data: {}, operation, originalDoc: doc, req } as never)
  expect(await revalidation.afterChange({ doc, operation, req } as never)).toEqual(doc)
  return revalidateTag.mock.calls.map(([tag]) => tag as string)
}

async function expiredByDelete(revalidation: Revalidation, doc: object) {
  revalidateTag.mockReset()
  expect(await revalidation.afterDelete({ doc } as never)).toEqual(doc)
  return revalidateTag.mock.calls.map(([tag]) => tag as string)
}

const ALL_GUIDES = [
  GUIDE_PAGES_TAG,
  ACHIEVEMENT_PAGES_TAG,
  DOFUS_GUIDES_TAG,
  CHECKLISTS_TAG,
  PAGES_TAG,
]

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
})

describe('guías de misión', () => {
  it('publicar, cambiar el título o borrar una guía publicada caduca todo lo que la enseña', async () => {
    const draft = row({ _status: 'draft' })
    for (const tags of [
      await expiredBy(questGuidesRevalidation, draft, row()),
      await expiredBy(questGuidesRevalidation, row(), row({ title: 'Otra' })),
      await expiredBy(questGuidesRevalidation, row(), row({ summary: { level: 20 } })),
      await expiredByDelete(questGuidesRevalidation, row()),
    ]) {
      expect(tags).toEqual(expect.arrayContaining(ALL_GUIDES))
    }
  })

  it('cambiar solo su cuerpo o sus recompensas caduca solo su página y el sitemap', async () => {
    for (const after of [
      row({ body: 'otro', summary: { rewards: 'unas', level: 10 } }),
      row({ body: 'texto', summary: { rewards: 'otras', level: 10 } }),
    ]) {
      const before = row({ body: 'texto', summary: { rewards: 'unas', level: 10 } })
      expect(await expiredBy(questGuidesRevalidation, before, after)).toEqual([
        docTag('quest-guides', 'la-pagina'),
        SITEMAP_TAG,
      ])
    }
  })

  it('cambiar la primera imagen de su cuerpo caduca todas: es la tarjeta «Siguiente misión» de la anterior', async () => {
    const image = (id: number) => ({ blockType: 'image', image: id })
    const text = (words: string) => ({
      blockType: 'richText',
      content: { root: { children: [{ type: 'paragraph', text: words }] } },
    })
    const step = (...body: object[]) => ({ blockType: 'step', body })
    const guide = (...body: object[]) => row({ body })
    // El texto cambia y la primera imagen sigue: solo su página.
    expect(
      await expiredBy(
        questGuidesRevalidation,
        guide(step(text('a'), image(7)), image(8)),
        guide(step(text('b'), image(7)), image(9)),
      ),
    ).toEqual([docTag('quest-guides', 'la-pagina'), SITEMAP_TAG])
    // Otra primera imagen, también la subida dentro de un texto de un paso: todas.
    const upload = (id: number) => ({
      blockType: 'richText',
      content: { root: { children: [{ type: 'upload', value: id }] } },
    })
    for (const after of [guide(step(image(5)), image(8)), guide(step(upload(5)), image(7))]) {
      expect(
        await expiredBy(questGuidesRevalidation, guide(step(text('a'), image(7))), after),
      ).toEqual(expect.arrayContaining(ALL_GUIDES))
    }
  })

  it('borrar un borrador no caduca nada', async () => {
    expect(await expiredByDelete(questGuidesRevalidation, row({ _status: 'draft' }))).toEqual([])
  })

  it('un archivo nuevo no caduca nada; cambiarlo o borrarlo caduca todo: sale en todas', async () => {
    const [afterChange] = Media.hooks?.afterChange ?? []
    const [afterDelete] = Media.hooks?.afterDelete ?? []
    revalidateTag.mockReset()
    await afterChange({ doc: { id: 1 }, operation: 'create' } as never)
    expect(revalidateTag).not.toHaveBeenCalled()
    await afterChange({ doc: { id: 1 }, operation: 'update' } as never)
    for (const tag of ALL_GUIDES) expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 })
    revalidateTag.mockReset()
    await afterDelete({ doc: { id: 1 } } as never)
    for (const tag of ALL_GUIDES) expect(revalidateTag).toHaveBeenCalledWith(tag, { expire: 0 })
  })
})

describe('páginas de logro', () => {
  it.each([
    ['achievement-pages', achievementPagesRevalidation],
    ['achievement-groups', achievementGroupsRevalidation],
  ])(
    '%s: cualquier cambio publicado caduca logros, guías, guías de Dofus y checklists',
    async (_, revalidation) => {
      // Sin campos propios: las guías y las guías de Dofus leen la página entera.
      for (const tags of [
        await expiredBy(revalidation, row(), row({ intro: 'otra' })),
        await expiredByDelete(revalidation, row()),
      ]) {
        expect(tags).toEqual(
          expect.arrayContaining([
            ACHIEVEMENT_PAGES_TAG,
            GUIDE_PAGES_TAG,
            DOFUS_GUIDES_TAG,
            CHECKLISTS_TAG,
          ]),
        )
      }
    },
  )
})

describe('guías de Dofus', () => {
  it('un cambio que enseñan otras páginas caduca las guías de Dofus, las guías y las checklists', async () => {
    for (const tags of [
      await expiredBy(dofusGuidesRevalidation, row(), row({ name: 'Otro' })),
      await expiredByDelete(dofusGuidesRevalidation, row()),
    ]) {
      expect(tags).toEqual(
        expect.arrayContaining([DOFUS_GUIDES_TAG, GUIDE_PAGES_TAG, CHECKLISTS_TAG]),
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
  it('un cambio que enseñan otras páginas caduca las checklists y las guías de Dofus', async () => {
    expect(CHECKLISTS_TAG).toBe('checklists')
    for (const tags of [
      await expiredBy(checklistsRevalidation, row(), row({ name: 'Otra' })),
      await expiredByDelete(checklistsRevalidation, row()),
    ]) {
      // La guía de su Dofus enlaza la checklist publicada en la web: cambia con ella.
      expect(tags).toEqual(expect.arrayContaining([CHECKLISTS_TAG, DOFUS_GUIDES_TAG]))
    }
  })

  it('cambiar solo sus pasos caduca su página, el sitemap y el porcentaje de los carteles', async () => {
    expect(await expiredBy(checklistsRevalidation, row(), row({ steps: [] }))).toEqual([
      docTag('checklists', 'la-pagina'),
      SITEMAP_TAG,
      CHECKLIST_POSTER_TAG,
    ])
  })
})

describe('pages', () => {
  it('un cambio que enseñan otras páginas caduca las páginas', async () => {
    expect(PAGES_TAG).toBe('pages')
    expect(await expiredBy(pagesRevalidation, row(), row({ title: 'Otra' }))).toEqual([PAGES_TAG])
    expect(await expiredByDelete(pagesRevalidation, row())).toEqual([PAGES_TAG])
  })

  it('cambiar solo su cuerpo caduca solo su página y el sitemap', async () => {
    expect(await expiredBy(pagesRevalidation, row(), row({ body: 'otro' }))).toEqual([
      docTag('pages', 'la-pagina'),
      SITEMAP_TAG,
    ])
  })
})
