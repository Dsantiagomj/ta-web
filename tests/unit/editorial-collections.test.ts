import type { CollectionConfig } from 'payload'
import { describe, expect, it, vi } from 'vitest'

import { AchievementPages } from '@/collections/AchievementPages'
import { Checklists } from '@/collections/Checklists'
import { ClassPages } from '@/collections/ClassPages'
import { DofusGuides } from '@/collections/DofusGuides'
import { DungeonPages } from '@/collections/DungeonPages'
import { Pages } from '@/collections/Pages'
import { QuestGuides } from '@/collections/QuestGuides'

import { layoutFields } from './helpers/fields'

// Lo que hacen hoy las colecciones que Torre edita y publica: quién puede qué, qué hooks corren
// y en qué orden, cuántas versiones guardan y cómo es la marca de la importación. Un cambio de
// cómo se escriben no cambia nada de esto; si una prueba de aquí falla, cambió el comportamiento.
//
// Los hooks que salen de una fábrica se nombran con ella y su argumento, para ver también que
// cada colección pasa el suyo: `trackSlugMove(pages)`.

type Labelled = { hookLabel?: string }

const { label } = vi.hoisted(() => ({
  label: <T extends object>(made: T, name: string): T => Object.assign(made, { hookLabel: name }),
}))

vi.mock('@/collections/root-slug', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/collections/root-slug')>()
  return {
    ...real,
    rejectSharedSlug: (slug: Parameters<typeof real.rejectSharedSlug>[0]) =>
      label(real.rejectSharedSlug(slug), `rejectSharedSlug(${slug})`),
  }
})

vi.mock('@/collections/slug-redirects', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/collections/slug-redirects')>()
  return {
    ...real,
    trackSlugMove: (slug: Parameters<typeof real.trackSlugMove>[0]) =>
      label(real.trackSlugMove(slug), `trackSlugMove(${slug})`),
    applySlugMove: (slug: Parameters<typeof real.applySlugMove>[0]) =>
      label(real.applySlugMove(slug), `applySlugMove(${slug})`),
  }
})

vi.mock('@/collections/content-date', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/collections/content-date')>()
  return {
    ...real,
    trackContentDate: (slug: Parameters<typeof real.trackContentDate>[0]) =>
      label(real.trackContentDate(slug), `trackContentDate(${slug})`),
  }
})

vi.mock('@/collections/public-change', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/collections/public-change')>()
  return {
    ...real,
    publicRevalidation: (...args: Parameters<typeof real.publicRevalidation>) => {
      const hooks = real.publicRevalidation(...args)
      return {
        beforeChange: label(hooks.beforeChange, `readPublishedRow(${args[0]})`),
        afterChange: label(hooks.afterChange, `revalidate(${args[0]})`),
        afterDelete: label(hooks.afterDelete, `revalidateDeleted(${args[0]})`),
      }
    },
  }
})

vi.mock('@/collections/delete-guard', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/collections/delete-guard')>()
  return {
    ...real,
    refuseReferencedDelete: (slug: Parameters<typeof real.refuseReferencedDelete>[0]) =>
      label(real.refuseReferencedDelete(slug), `refuseReferencedDelete(${slug})`),
  }
})

vi.mock('@/collections/locked-once-saved', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/collections/locked-once-saved')>()
  return {
    ...real,
    rememberRowsWithoutId: (path: string) =>
      label(real.rememberRowsWithoutId(path), `rememberRowsWithoutId(${path})`),
  }
})

vi.mock('@/collections/editorial-access', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/collections/editorial-access')>()
  return {
    ...real,
    adminOrNotImported: (marker: Parameters<typeof real.adminOrNotImported>[0]) =>
      label(real.adminOrNotImported(marker), `adminOrNotImported(${marker})`),
  }
})

/** El nombre de una función; una sin nombre no se podría distinguir de otra. */
function nameOf(fn: unknown): string {
  const name = (fn as Labelled).hookLabel ?? (fn as { name?: string }).name
  if (!name) throw new Error('Una función sin nombre: ponle uno o etiquétala en esta prueba')
  return name
}

/** Cada función de un objeto (o de sus listas) por su nombre. */
const names = (entries: object | undefined) =>
  Object.fromEntries(
    Object.entries(entries ?? {}).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.map(nameOf) : nameOf(value),
    ]),
  )

function importSnapshotOf(collection: CollectionConfig) {
  const found = layoutFields(collection.fields).filter(
    (field) => 'name' in field && field.name === 'importSnapshot',
  )
  expect(found).toHaveLength(1)
  const { access, hooks, ...rest } = found[0] as unknown as Record<string, object | undefined>
  return { ...rest, access: names(access), hooks: names(hooks) }
}

/** Leer, crear y editar es igual en todas; borrar, no. */
const accessWith = (remove: string) => ({
  read: 'readPublishedOrAll',
  create: 'isPanelUser',
  update: 'isPanelUser',
  delete: remove,
})

const SNAPSHOT = {
  name: 'importSnapshot',
  type: 'json',
  admin: { hidden: true },
  access: { read: 'isPanelUserField', update: 'isAdminField' },
}
const CLEARED_ON_DUPLICATE = { ...SNAPSHOT, hooks: { beforeDuplicate: ['clearOnDuplicate'] } }

interface Pinned {
  collection: CollectionConfig
  access: Record<string, string>
  hooks: Record<string, string[]>
  importSnapshot: object
  /** Lo que solo tiene esa colección. */
  extra?: Partial<Pick<CollectionConfig, 'defaultSort' | 'disableDuplicate'>>
  endpoints?: string[]
  /** Si guarda «Actualizado el» (contentUpdatedAt). */
  contentDate: boolean
}

const sectionPage = (collection: CollectionConfig, slug: string): Pinned => ({
  collection,
  access: accessWith('adminOrNotImported(importSnapshot)'),
  hooks: {
    beforeValidate: [`rejectSharedSlug(${slug})`],
    beforeChange: [`trackSlugMove(${slug})`, `readPublishedRow(${slug})`],
    afterChange: [`revalidate(${slug})`, `applySlugMove(${slug})`],
    afterDelete: [`revalidateDeleted(${slug})`],
  },
  importSnapshot: CLEARED_ON_DUPLICATE,
  contentDate: false,
})

const PINNED: Record<string, Pinned> = {
  'quest-guides': {
    collection: QuestGuides,
    access: accessWith('adminOrNotImported(originalUrl)'),
    hooks: {
      beforeValidate: [
        'fillFromQuest',
        'rejectSharedSlug(quest-guides)',
        'dropEmptyStepsOnPublish',
      ],
      beforeChange: [
        'trackSlugMove(quest-guides)',
        'trackContentDate(quest-guides)',
        'readPublishedRow(quest-guides)',
      ],
      afterChange: ['revalidate(quest-guides)', 'applySlugMove(quest-guides)'],
      beforeDelete: ['refuseReferencedDelete(quest-guides)'],
      afterDelete: ['revalidateDeleted(quest-guides)'],
    },
    importSnapshot: CLEARED_ON_DUPLICATE,
    contentDate: true,
  },
  'achievement-pages': {
    collection: AchievementPages,
    access: accessWith('isAdmin'),
    hooks: {
      beforeValidate: ['fillAchievementPage', 'rejectSharedSlug(achievement-pages)'],
      beforeChange: [
        'trackSlugMove(achievement-pages)',
        'trackContentDate(achievement-pages)',
        'readPublishedRow(achievement-pages)',
      ],
      afterChange: ['revalidate(achievement-pages)', 'applySlugMove(achievement-pages)'],
      beforeDelete: ['refuseReferencedDelete(achievement-pages)'],
      afterDelete: ['revalidateDeleted(achievement-pages)'],
    },
    importSnapshot: CLEARED_ON_DUPLICATE,
    contentDate: true,
  },
  'dofus-guides': {
    collection: DofusGuides,
    access: accessWith('adminOrNotImported(importSnapshot)'),
    hooks: {
      beforeValidate: ['rejectSharedSlug(dofus-guides)'],
      beforeChange: [
        'trackSlugMove(dofus-guides)',
        'trackContentDate(dofus-guides)',
        'readPublishedRow(dofus-guides)',
      ],
      afterChange: ['revalidate(dofus-guides)', 'applySlugMove(dofus-guides)'],
      beforeDelete: ['refuseReferencedDelete(dofus-guides)'],
      afterDelete: ['revalidateDeleted(dofus-guides)'],
    },
    importSnapshot: CLEARED_ON_DUPLICATE,
    extra: { defaultSort: 'order' },
    contentDate: true,
  },
  checklists: {
    collection: Checklists,
    access: accessWith('adminOrNotImported(importSnapshot)'),
    hooks: {
      beforeOperation: ['rememberRowsWithoutId(prerequisites.groups.rows)'],
      beforeValidate: ['rejectSharedSlug(checklists)', 'keepStepIds'],
      beforeChange: [
        'trackSlugMove(checklists)',
        'trackContentDate(checklists)',
        'readPublishedRow(checklists)',
      ],
      afterChange: ['revalidate(checklists)', 'applySlugMove(checklists)'],
      afterDelete: ['revalidateDeleted(checklists)'],
    },
    importSnapshot: CLEARED_ON_DUPLICATE,
    // Una copia compartiría el progreso con la original: no se duplica.
    extra: { defaultSort: 'order', disableDuplicate: true },
    endpoints: ['/poster-progress', '/guide-needs'],
    contentDate: true,
  },
  pages: {
    collection: Pages,
    access: accessWith('adminOrNotImported(importSnapshot)'),
    hooks: {
      beforeOperation: ['planPagesDelete'],
      beforeValidate: ['rejectSharedSlug(pages)'],
      beforeChange: ['trackSlugMove(pages)', 'trackContentDate(pages)', 'readPublishedRow(pages)'],
      afterChange: ['revalidate(pages)', 'applySlugMove(pages)'],
      afterDelete: ['revalidateDeleted(pages)'],
      beforeDelete: ['refuseReferencedDelete(pages)'],
    },
    importSnapshot: CLEARED_ON_DUPLICATE,
    contentDate: true,
  },
  'class-pages': sectionPage(ClassPages, 'class-pages'),
  'dungeon-pages': sectionPage(DungeonPages, 'dungeon-pages'),
}

describe.each(Object.entries(PINNED))('%s', (slug, pinned) => {
  const { collection } = pinned

  it('quién lee, crea, edita y borra', () => {
    expect(collection.slug).toBe(slug)
    expect(names(collection.access)).toEqual(pinned.access)
  })

  it('sus hooks, en su orden', () => {
    expect(names(collection.hooks)).toEqual(pinned.hooks)
  })

  it('borradores, con 50 versiones de cada documento', () => {
    expect(collection.versions).toEqual({ drafts: true, maxPerDoc: 50 })
  })

  it('la marca de la importación', () => {
    expect(importSnapshotOf(collection)).toEqual(pinned.importSnapshot)
  })

  it('«Actualizado el», donde se guarda', () => {
    const dates = layoutFields(collection.fields).filter(
      (field) => 'name' in field && field.name === 'contentUpdatedAt',
    )
    expect(dates).toHaveLength(pinned.contentDate ? 1 : 0)
  })

  it('lo que solo tiene esa colección', () => {
    const { defaultSort, disableDuplicate } = collection
    expect({ defaultSort, disableDuplicate }).toEqual({
      defaultSort: undefined,
      disableDuplicate: undefined,
      ...pinned.extra,
    })
    const endpoints = (collection.endpoints || []).map(({ path }) => path)
    expect(endpoints).toEqual(pinned.endpoints ?? [])
    expect(collection.admin).toMatchObject({ group: 'Contenido', hideAPIURL: true })
  })
})
