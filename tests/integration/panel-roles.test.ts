import { Forbidden, type CollectionSlug, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { User } from '@/payload-types'

import { createPanelUser, startPayload, tinyPng } from './payload'

// Los papeles del panel (docs/research/backlog.md, A-15): el editor crea, edita y publica;
// solo el administrador borra lo importado y las imágenes, y gestiona los usuarios.

let payload: Payload
let admin: User
let editor: User

const PREFIX = 'prueba-papeles'
const ACHIEVEMENT_IDS = [990_501, 990_502, 990_503]
const CATEGORY_IDS = [990_511, 990_512, 990_513]

async function cleanUp() {
  for (const collection of [
    'checklists',
    'dofus-guides',
    'pages',
    'class-pages',
    'dungeon-pages',
    'achievement-pages',
    'achievement-groups',
    'quest-guides',
  ] as const) {
    await payload.delete({ collection, where: { slug: { like: PREFIX } } })
  }
  await payload.delete({ collection: 'achievements', where: { dofusId: { in: ACHIEVEMENT_IDS } } })
  await payload.delete({
    collection: 'achievement-categories',
    where: { dofusId: { in: CATEGORY_IDS } },
  })
  await payload.delete({ collection: 'media', where: { alt: { like: PREFIX } } })
}

let counter = 0
const nextSlug = () => `${PREFIX}-${++counter}`

/** Lo mínimo para crear un documento de cada colección editorial. */
const editorial: Record<string, () => Promise<Record<string, unknown>>> = {
  'quest-guides': async () => ({ title: 'Guía de prueba', slug: nextSlug() }),
  'achievement-pages': async () => {
    const dofusId = ACHIEVEMENT_IDS[counter % ACHIEVEMENT_IDS.length]!
    await payload.delete({ collection: 'achievement-pages', where: { slug: { like: PREFIX } } })
    await payload.delete({ collection: 'achievements', where: { dofusId: { equals: dofusId } } })
    const achievement = await payload.create({
      collection: 'achievements',
      data: { dofusId, name: `Logro de prueba ${dofusId}` },
    })
    return { achievement: achievement.id, name: 'Página de prueba', slug: nextSlug() }
  },
  'achievement-groups': async () => ({ name: 'Metalogro de prueba', slug: nextSlug() }),
  'dofus-guides': async () => ({ name: 'Dofus de prueba', slug: nextSlug(), order: 900 }),
  checklists: async () => ({ name: 'Checklist de prueba', slug: nextSlug(), order: 900 }),
}

/** La marca que deja la importación en cada colección. */
const IMPORTED: Record<string, Record<string, unknown>> = {
  'quest-guides': { originalUrl: 'https://www.torrentearcano.com/aprendizaje-escudero' },
  'dofus-guides': { importSnapshot: {} },
  checklists: { importSnapshot: {} },
  'achievement-pages': {},
  'achievement-groups': {},
}

/** Donde un editor borra lo que no vino de la importación. */
const HAND_MADE_DELETABLE = new Set<string>(['quest-guides', 'dofus-guides', 'checklists'])

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  admin = await createPanelUser(payload, 'admin')
  editor = await createPanelUser(payload, 'editor')
})

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

describe.each(Object.keys(editorial) as CollectionSlug[])('papeles en %s', (collection) => {
  const create = async (user: User) =>
    payload.create({
      collection,
      data: { ...(await editorial[collection]!()), _status: 'draft' } as never,
      draft: true,
      user,
      overrideAccess: false,
    })

  it('el editor crea, edita y publica', async () => {
    const created = await create(editor)
    const published = await payload.update({
      collection,
      id: created.id,
      data: { _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    expect((published as { _status?: string })._status).toBe('published')
  })

  const count = async (id: number | string) =>
    (await payload.count({ collection, where: { id: { equals: id } } })).totalDocs

  it('el editor no borra lo importado; el administrador sí', async () => {
    // Como lo deja la importación: con su marca (o, en las de DofusDB, siempre).
    const created = await payload.create({
      collection,
      data: { ...(await editorial[collection]!()), ...IMPORTED[collection] } as never,
    })
    await expect(
      payload.delete({ collection, id: created.id, user: editor, overrideAccess: false }),
    ).rejects.toThrow()
    expect(await count(created.id)).toBe(1)

    await payload.delete({ collection, id: created.id, user: admin, overrideAccess: false })
    expect(await count(created.id)).toBe(0)
  })

  it(
    HAND_MADE_DELETABLE.has(collection)
      ? 'el editor borra lo que se hizo a mano'
      : 'el editor tampoco borra lo que se hizo a mano: sale de DofusDB',
    async () => {
      const created = await create(editor)
      const attempt = payload.delete({
        collection,
        id: created.id,
        user: editor,
        overrideAccess: false,
      })
      if (HAND_MADE_DELETABLE.has(collection)) {
        await attempt
        expect(await count(created.id)).toBe(0)
      } else {
        await expect(attempt).rejects.toBeInstanceOf(Forbidden)
        expect(await count(created.id)).toBe(1)
      }
    },
  )
})

describe('lo importado y sus copias', () => {
  it('una copia de una guía importada ya no es importada: el editor la borra', async () => {
    const original = await payload.create({
      collection: 'quest-guides',
      data: {
        title: 'Guía importada',
        slug: nextSlug(),
        originalUrl: 'https://www.torrentearcano.com/guia-importada',
      },
    })
    const copy = await payload.duplicate({
      collection: 'quest-guides',
      id: original.id,
      data: { slug: nextSlug() },
      user: editor,
      overrideAccess: false,
    })
    expect(copy.originalUrl ?? null).toBeNull()
    await payload.delete({
      collection: 'quest-guides',
      id: copy.id,
      user: editor,
      overrideAccess: false,
    })
    const count = await payload.count({
      collection: 'quest-guides',
      where: { id: { equals: copy.id } },
    })
    expect(count.totalDocs).toBe(0)
  })

  it('la copia de una guía de Dofus importada pierde su marca de importación', async () => {
    const original = await payload.create({
      collection: 'dofus-guides',
      data: {
        name: 'Dofus importado',
        slug: nextSlug(),
        order: 906,
        state: 'preparing',
        importSnapshot: { name: 'Dofus importado' },
        originalUrl: 'https://www.torrentearcano.com/dofus-importado',
      },
    })
    const copy = await payload.duplicate({
      collection: 'dofus-guides',
      id: original.id,
      data: { slug: nextSlug() },
      user: editor,
      overrideAccess: false,
    })
    expect(copy.importSnapshot ?? null).toBeNull()
    expect(copy.originalUrl ?? null).toBeNull()
    await payload.delete({
      collection: 'dofus-guides',
      id: copy.id,
      user: editor,
      overrideAccess: false,
    })
  })

  // El botón «Duplicar» del panel guarda la copia como borrador, sin mandar nada más.
  const duplicate = async (collection: CollectionSlug, id: number) =>
    (await payload.duplicate({
      collection,
      id,
      draft: true,
      depth: 0,
      user: editor,
      overrideAccess: false,
    })) as unknown as { id: number; slug: string } & Record<string, unknown>

  it.each([
    ['achievement-pages', 'achievement', 'achievements'],
    ['achievement-groups', 'category', 'achievement-categories'],
    ['dofus-guides', 'dofus', 'items'],
  ] as const)(
    'una copia de %s empieza sin su enlace a DofusDB: solo lo lleva un documento',
    async (collection, link, source) => {
      const dofusId = 990_521
      await payload.delete({ collection: source, where: { dofusId: { equals: dofusId } } })
      const linked = await payload.create({
        collection: source,
        data: { dofusId, name: 'De DofusDB' } as never,
      })
      const slug = nextSlug()
      const original = await payload.create({
        collection,
        data: { name: 'Enlazado', slug, order: 907, [link]: linked.id } as never,
      })
      const copy = await duplicate(collection, original.id)
      expect(copy[link] ?? null).toBeNull()
      expect(copy.name).toBe('Enlazado')
      const kept = await payload.findByID({ collection, id: original.id, depth: 0 })
      expect((kept as unknown as Record<string, unknown>)[link]).toBe(linked.id)
      await payload.delete({ collection, where: { slug: { like: slug } } })
      await payload.delete({ collection: source, where: { dofusId: { equals: dofusId } } })
    },
  )

  it.each([
    ['quest-guides', { title: 'Guía' }],
    ['achievement-pages', { name: 'Logro' }],
    ['achievement-groups', { name: 'Metalogro' }],
    ['dofus-guides', { name: 'Dofus', order: 908 }],
    ['pages', { title: 'Página' }],
    ['class-pages', { title: 'Clase', state: 'preparing' }],
    ['dungeon-pages', { title: 'Mazmorra', state: 'preparing' }],
  ] as const)(
    'cada copia de %s sale con una dirección válida y libre',
    async (collection, data) => {
      const slug = nextSlug()
      const original = await payload.create({ collection, data: { ...data, slug } as never })
      const first = await duplicate(collection, original.id)
      const second = await duplicate(collection, original.id)
      const third = await duplicate(collection, first.id)
      expect([first.slug, second.slug, third.slug]).toEqual([
        `${slug}-copia`,
        `${slug}-copia-2`,
        `${slug}-copia-3`,
      ])
      await payload.delete({ collection, where: { slug: { like: slug } } })
    },
  )

  it('la copia de una página de logro pierde la marca de la importación de su prosa', async () => {
    const original = await payload.create({
      collection: 'achievement-pages',
      data: {
        name: 'Logro con prosa importada',
        slug: nextSlug(),
        importSnapshot: { intro: 'Prosa importada' },
      } as never,
    })
    const copy = await payload.duplicate({
      collection: 'achievement-pages',
      id: original.id,
      data: { slug: nextSlug() },
      user: editor,
      overrideAccess: false,
    })
    expect(copy.importSnapshot ?? null).toBeNull()
    const kept = await payload.findByID({ collection: 'achievement-pages', id: original.id })
    expect(kept.importSnapshot).toEqual({ intro: 'Prosa importada' })
    // Un logro solo lo borra un administrador, también una copia.
    await payload.delete({
      collection: 'achievement-pages',
      id: copy.id,
      user: admin,
      overrideAccess: false,
    })
  })

  it('una dirección de Squarespace vacía no cuenta como importada', async () => {
    const guide = await payload.create({
      collection: 'quest-guides',
      data: { title: 'Guía sin dirección', slug: nextSlug(), originalUrl: '' },
    })
    await payload.delete({
      collection: 'quest-guides',
      id: guide.id,
      user: editor,
      overrideAccess: false,
    })
    const count = await payload.count({
      collection: 'quest-guides',
      where: { id: { equals: guide.id } },
    })
    expect(count.totalDocs).toBe(0)
  })
})

/** Lo que recibe del campo `field` un visitante (sin `user`) o una cuenta del panel. */
async function seenBy(collection: CollectionSlug, id: number, field: string, user?: User) {
  const doc = await payload.findByID({
    collection,
    id,
    depth: 0,
    overrideAccess: false,
    ...(user && { user }),
  })
  return (doc as unknown as Record<string, unknown>)[field]
}

/** Las marcas de importación que decide quién borra o qué rehace la importación. */
const MARKERS: [CollectionSlug, string, unknown, () => Promise<Record<string, unknown>>][] = [
  [
    'quest-guides',
    'originalUrl',
    'https://www.torrentearcano.com/guia-marcada',
    editorial['quest-guides']!,
  ],
  ['quest-guides', 'importSnapshot', { title: 'Guía marcada' }, editorial['quest-guides']!],
  ['dofus-guides', 'importSnapshot', { name: 'Dofus marcado' }, editorial['dofus-guides']!],
  ['checklists', 'importSnapshot', { name: 'Checklist marcada' }, editorial.checklists!],
  [
    'achievement-pages',
    'importSnapshot',
    { intro: 'Prosa marcada' },
    editorial['achievement-pages']!,
  ],
  ...(['pages', 'class-pages', 'dungeon-pages'] as const).map(
    (collection) =>
      [
        collection,
        'importSnapshot',
        { title: 'Página marcada' },
        async () => ({ title: 'Página de prueba', slug: nextSlug(), state: 'preparing' }),
      ] as [CollectionSlug, string, unknown, () => Promise<Record<string, unknown>>],
  ),
]

describe.each(MARKERS)('la marca de importación de %s (%s)', (collection, marker, value, data) => {
  const imported = async () =>
    (await payload.create({
      collection,
      data: { ...(await data()), [marker]: value } as never,
    })) as unknown as { id: number } & Record<string, unknown>
  const stored = async (id: number) => {
    const doc = await payload.findByID({ collection, id, depth: 0, draft: true })
    return (doc as unknown as Record<string, unknown>)[marker]
  }

  it('un editor no la vacía para poder borrarlo después', async () => {
    const doc = await imported()
    for (const empty of marker === 'originalUrl' ? ['', null] : [null]) {
      await payload.update({
        collection,
        id: doc.id,
        data: { [marker]: empty } as never,
        user: editor,
        overrideAccess: false,
      })
      expect(await stored(doc.id)).toEqual(value)
    }
    if (marker === 'originalUrl' || collection !== 'quest-guides') {
      await expect(
        payload.delete({ collection, id: doc.id, user: editor, overrideAccess: false }),
      ).rejects.toThrow()
    }
    await payload.delete({ collection, id: doc.id, user: admin, overrideAccess: false })
  })

  it('un visitante no la ve; un editor sí', async () => {
    const doc = (await payload.create({
      collection,
      data: { ...(await data()), [marker]: value, _status: 'published' } as never,
    })) as unknown as { id: number }
    expect(await seenBy(collection, doc.id, marker)).toBeUndefined()
    expect(await seenBy(collection, doc.id, marker, editor)).toEqual(value)
    await payload.delete({ collection, id: doc.id })
  })

  it('un administrador sí la cambia', async () => {
    const doc = await imported()
    await payload.update({
      collection,
      id: doc.id,
      data: { [marker]: null } as never,
      user: admin,
      overrideAccess: false,
    })
    expect((await stored(doc.id)) ?? null).toBeNull()
    await payload.delete({ collection, id: doc.id, user: admin, overrideAccess: false })
  })
})

describe('la marca de importación del índice de checklists', () => {
  it('un editor no la vacía; un administrador, sí', async () => {
    const snapshot = { teaserName: 'Huevo marcado' }
    await payload.updateGlobal({ slug: 'checklists-index', data: { importSnapshot: snapshot } })
    const stored = async () =>
      (await payload.findGlobal({ slug: 'checklists-index', showHiddenFields: true }))
        .importSnapshot
    try {
      await payload.updateGlobal({
        slug: 'checklists-index',
        data: { importSnapshot: null },
        user: editor,
        overrideAccess: false,
      })
      expect(await stored()).toEqual(snapshot)

      await payload.updateGlobal({
        slug: 'checklists-index',
        data: { importSnapshot: null },
        user: admin,
        overrideAccess: false,
      })
      expect((await stored()) ?? null).toBeNull()
    } finally {
      await payload.updateGlobal({ slug: 'checklists-index', data: { importSnapshot: null } })
    }
  })
})

describe('papeles en media', () => {
  it('el editor sube y edita imágenes, pero no las borra; el administrador sí', async () => {
    const created = await payload.create({
      collection: 'media',
      data: { alt: `${PREFIX} imagen` },
      file: tinyPng(),
      user: editor,
      overrideAccess: false,
    })
    const updated = await payload.update({
      collection: 'media',
      id: created.id,
      data: { alt: `${PREFIX} imagen cambiada` },
      user: editor,
      overrideAccess: false,
    })
    expect(updated.alt).toBe(`${PREFIX} imagen cambiada`)

    await expect(
      payload.delete({ collection: 'media', id: created.id, user: editor, overrideAccess: false }),
    ).rejects.toBeInstanceOf(Forbidden)

    await payload.delete({
      collection: 'media',
      id: created.id,
      user: admin,
      overrideAccess: false,
    })
    const remaining = await payload.count({
      collection: 'media',
      where: { id: { equals: created.id } },
    })
    expect(remaining.totalDocs).toBe(0)
  })
})

describe('papeles en users', () => {
  it('una cuenta nueva es editora salvo que diga lo contrario', async () => {
    const email = `nuevo-${counter}-${Date.now()}@torrentearcano.test`
    const created = await payload.create({
      collection: 'users',
      data: { email, password: 'una-clave-de-prueba' },
      user: admin,
      overrideAccess: false,
    })
    expect(created.role).toBe('editor')
    await payload.delete({ collection: 'users', id: created.id })
  })

  it('el administrador crea, cambia y borra cuentas, y da el papel de administrador', async () => {
    const created = await payload.create({
      collection: 'users',
      data: { email: `otro-${Date.now()}@torrentearcano.test`, password: 'una-clave-de-prueba' },
      user: admin,
      overrideAccess: false,
    })
    const promoted = await payload.update({
      collection: 'users',
      id: created.id,
      data: { role: 'admin' },
      user: admin,
      overrideAccess: false,
    })
    expect(promoted.role).toBe('admin')

    await payload.delete({
      collection: 'users',
      id: created.id,
      user: admin,
      overrideAccess: false,
    })
    const remaining = await payload.count({
      collection: 'users',
      where: { id: { equals: created.id } },
    })
    expect(remaining.totalDocs).toBe(0)
  })

  it('el editor solo ve su cuenta y no crea ni borra cuentas', async () => {
    const found = await payload.find({ collection: 'users', user: editor, overrideAccess: false })
    expect(found.docs.map((doc) => doc.id)).toEqual([editor.id])

    await expect(
      payload.findByID({ collection: 'users', id: admin.id, user: editor, overrideAccess: false }),
    ).rejects.toThrow()

    await expect(
      payload.create({
        collection: 'users',
        data: { email: `colado-${Date.now()}@torrentearcano.test`, password: 'otra-clave' },
        user: editor,
        overrideAccess: false,
      }),
    ).rejects.toBeInstanceOf(Forbidden)

    await expect(
      payload.delete({ collection: 'users', id: admin.id, user: editor, overrideAccess: false }),
    ).rejects.toBeInstanceOf(Forbidden)
  })

  it('el editor cambia su nombre, pero no su papel ni la cuenta de otro', async () => {
    const renamed = await payload.update({
      collection: 'users',
      id: editor.id,
      data: { name: 'Ayudante', role: 'admin' },
      user: editor,
      overrideAccess: false,
    })
    expect(renamed.name).toBe('Ayudante')
    expect(renamed.role).toBe('editor')

    await expect(
      payload.update({
        collection: 'users',
        id: admin.id,
        data: { name: 'Robado' },
        user: editor,
        overrideAccess: false,
      }),
    ).rejects.toBeInstanceOf(Forbidden)
  })

  it('tampoco en lote: no borra ni degrada a la vez a todos los administradores', async () => {
    const second = await createPanelUser(payload, 'admin')
    await payload.db.deleteMany({
      collection: 'users',
      where: { id: { not_in: [admin.id, second.id, editor.id] } },
    })
    const both = { id: { in: [admin.id, second.id] } }

    const deleted = await payload
      .delete({ collection: 'users', where: both, user: admin, overrideAccess: false })
      .then(
        (result) => result.errors.map((error) => error.message).join(' '),
        (error: Error) => error.message,
      )
    expect(deleted).toContain('Tiene que quedar al menos un administrador')

    const demoted = await payload
      .update({
        collection: 'users',
        where: both,
        data: { role: 'editor' },
        user: admin,
        overrideAccess: false,
      })
      .then(
        (result) => result.errors.map((error) => error.message).join(' '),
        (error: Error) => error.message,
      )
    expect(demoted).toContain('Tiene que quedar al menos un administrador')

    const admins = await payload.find({ collection: 'users', where: { role: { equals: 'admin' } } })
    expect(admins.docs.map((doc) => doc.id).sort()).toEqual([admin.id, second.id].sort())

    // Uno de dos sí: queda el otro.
    await payload.delete({ collection: 'users', id: second.id, user: admin, overrideAccess: false })
  })

  it('no deja el panel sin administradores', async () => {
    // Las cuentas de las demás pruebas, fuera: este administrador queda solo.
    await payload.db.deleteMany({
      collection: 'users',
      where: { id: { not_in: [admin.id, editor.id] } },
    })
    await expect(
      payload.update({
        collection: 'users',
        id: admin.id,
        data: { role: 'editor' },
        user: admin,
        overrideAccess: false,
      }),
    ).rejects.toThrow('Tiene que quedar al menos un administrador')
    await expect(
      payload.delete({ collection: 'users', id: admin.id, user: admin, overrideAccess: false }),
    ).rejects.toThrow('Tiene que quedar al menos un administrador')
    expect((await payload.findByID({ collection: 'users', id: admin.id })).role).toBe('admin')
  })

  // La última del archivo: vacía la tabla de cuentas, sin hooks, para tener la base vacía.
  it('la primera cuenta, con la base vacía, es administradora', async () => {
    await payload.db.deleteMany({ collection: 'users', where: { id: { exists: true } } })
    // Como /admin/create-first-user: Payload la crea con overrideAccess.
    const first = await payload.create({
      collection: 'users',
      data: {
        email: `primera-${Date.now()}@torrentearcano.test`,
        password: 'la-primera-clave',
        role: 'editor',
      },
    })
    expect(first.role).toBe('admin')
    const second = await payload.create({
      collection: 'users',
      data: { email: `segunda-${Date.now()}@torrentearcano.test`, password: 'la-segunda' },
    })
    expect(second.role).toBe('editor')
    await payload.db.deleteMany({
      collection: 'users',
      where: { id: { in: [first.id, second.id] } },
    })
  })
})

// Una auditoría externa (2026-12-07) vio en la API pública lo que dejó la importación: la copia
// de Squarespace (`importSnapshot`) y la dirección de origen (`originalUrl`).
describe('lo de la importación no sale hacia los visitantes', () => {
  it('la dirección de origen de una imagen', async () => {
    const created = await payload.create({
      collection: 'media',
      data: { alt: `${PREFIX} importada`, originalUrl: 'https://images.squarespace-cdn.com/a.png' },
      file: tinyPng(),
    })
    expect(await seenBy('media', created.id, 'originalUrl')).toBeUndefined()
    expect(await seenBy('media', created.id, 'originalUrl', editor)).toBe(
      'https://images.squarespace-cdn.com/a.png',
    )
    await payload.delete({ collection: 'media', id: created.id })
  })

  it('la dirección antigua de una guía de Dofus', async () => {
    const created = await payload.create({
      collection: 'dofus-guides',
      data: {
        ...(await editorial['dofus-guides']!()),
        originalUrl: 'https://www.torrentearcano.com/dofus-de-prueba',
        _status: 'published',
      } as never,
    })
    expect(await seenBy('dofus-guides', created.id, 'originalUrl')).toBeUndefined()
    expect(await seenBy('dofus-guides', created.id, 'originalUrl', editor)).toBe(
      'https://www.torrentearcano.com/dofus-de-prueba',
    )
    await payload.delete({ collection: 'dofus-guides', id: created.id })
  })
})
