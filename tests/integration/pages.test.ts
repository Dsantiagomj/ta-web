import {
  createLocalReq,
  Forbidden,
  ValidationError,
  type Payload,
  type PayloadRequest,
} from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { linkHref } from '@/lib/guides/rich-links'
import { pageNavItems } from '@/lib/pages/page'
import { readPageNav, readSitePage } from '@/lib/pages/queries'
import type { User } from '@/payload-types'

import { createPanelUser, startPayload, tinyPng } from './payload'

// Las páginas sueltas de Torre (backlog B-09): el visitante solo lee lo publicado, Torre lo
// edita todo desde el panel, un editor no borra lo importado y su slug comparte la raíz con
// las guías.

let payload: Payload
let admin: User
let editor: User

const PREFIX = 'prueba-pagina'

async function cleanUp() {
  for (const collection of ['pages', 'quest-guides'] as const) {
    await payload.delete({ collection, where: { slug: { like: PREFIX } }, overrideAccess: true })
  }
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  admin = await createPanelUser(payload)
  editor = await createPanelUser(payload, 'editor')
})

afterAll(async () => {
  await cleanUp()
})

const page = (slug: string, state: 'published' | 'preparing' = 'published') => ({
  title: `Página ${slug}`,
  slug,
  state,
})

describe('acceso a las páginas', () => {
  it('un visitante solo lee las publicadas; Torre ve también los borradores', async () => {
    await payload.create({
      collection: 'pages',
      data: { ...page(`${PREFIX}-publicada`), _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    await payload.create({
      collection: 'pages',
      data: { ...page(`${PREFIX}-borrador`), _status: 'draft' },
      draft: true,
      user: editor,
      overrideAccess: false,
    })

    const where = { slug: { like: PREFIX } }
    const visitor = await payload.find({ collection: 'pages', where, overrideAccess: false })
    expect(visitor.docs.map((doc) => doc.slug)).toEqual([`${PREFIX}-publicada`])
    const visitorDraft = await payload.find({
      collection: 'pages',
      where,
      draft: true,
      overrideAccess: false,
    })
    expect(visitorDraft.docs.map((doc) => doc.slug)).toEqual([`${PREFIX}-publicada`])

    const panel = await payload.find({
      collection: 'pages',
      where,
      draft: true,
      user: editor,
      overrideAccess: false,
    })
    expect(panel.docs.map((doc) => doc.slug).sort()).toEqual([
      `${PREFIX}-borrador`,
      `${PREFIX}-publicada`,
    ])
  })

  it('un visitante no crea ni cambia páginas', async () => {
    await expect(
      payload.create({
        collection: 'pages',
        data: page(`${PREFIX}-anonima`),
        overrideAccess: false,
      }),
    ).rejects.toBeInstanceOf(Forbidden)
  })

  it('un editor borra lo que hizo a mano, pero no lo importado; un administrador, sí', async () => {
    const byHand = await payload.create({
      collection: 'pages',
      data: { ...page(`${PREFIX}-a-mano`), _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    const imported = await payload.create({
      collection: 'pages',
      data: {
        ...page(`${PREFIX}-importada`),
        importSnapshot: { title: 'Página importada' },
        _status: 'published',
      },
      overrideAccess: true,
    })

    await payload.delete({
      collection: 'pages',
      id: byHand.id,
      user: editor,
      overrideAccess: false,
    })
    await expect(
      payload.delete({ collection: 'pages', id: imported.id, user: editor, overrideAccess: false }),
    ).rejects.toThrow()
    await payload.delete({
      collection: 'pages',
      id: imported.id,
      user: admin,
      overrideAccess: false,
    })
  })
})

describe('una página con otras dentro', () => {
  const create = (slug: string, parent?: number, status: 'published' | 'draft' = 'published') =>
    payload.create({
      collection: 'pages',
      data: { ...page(`${PREFIX}-${slug}`), parent, _status: status },
      draft: status === 'draft',
      overrideAccess: true,
    })
  const remove = (id: number, user: User) =>
    payload.delete({ collection: 'pages', id, user, overrideAccess: false })

  it('no se borra, tampoco un administrador, y el mensaje las nombra', async () => {
    const parent = await create('madre')
    const first = await create('dentro-1', parent.id)
    const second = await create('dentro-2', parent.id, 'draft')
    const message =
      `Esta página tiene 2 páginas dentro: «Página ${PREFIX}-dentro-1» y ` +
      `«Página ${PREFIX}-dentro-2». Sácalas de ella antes de borrarla.`

    for (const user of [admin, editor]) {
      await expect(remove(parent.id, user)).rejects.toMatchObject({ message, status: 409 })
    }
    const kept = await payload.findByID({ collection: 'pages', id: first.id, depth: 0 })
    expect(kept.parent).toBe(parent.id)

    // Las de dentro sí se borran, y sin ninguna dentro ya se borra ella.
    await remove(first.id, editor)
    await payload.update({
      collection: 'pages',
      id: second.id,
      data: { parent: null },
      draft: true,
    })
    await remove(parent.id, editor)
    const left = await payload.count({ collection: 'pages', where: { id: { equals: parent.id } } })
    expect(left.totalDocs).toBe(0)
  })

  it('cuenta la que solo está dentro en su último borrador', async () => {
    const parent = await create('madre-borrador')
    const child = await create('dentro-borrador')
    await payload.update({
      collection: 'pages',
      id: child.id,
      data: { parent: parent.id },
      draft: true,
    })
    await expect(remove(parent.id, admin)).rejects.toThrow(`«Página ${PREFIX}-dentro-borrador»`)
  })

  // El borrado en lote del panel: los documentos de la selección se borran a la vez.
  describe('en un borrado en lote', () => {
    const removeAll = (
      pages: { id: number }[],
      user: User = admin,
      options: { overrideLock?: boolean; req?: PayloadRequest } = {},
    ) =>
      payload.delete({
        collection: 'pages',
        where: { and: [{ id: { in: pages.map(({ id }) => id) } }] },
        user,
        overrideAccess: false,
        ...options,
      })
    const remaining = async (pages: { id: number }[]) => {
      const { docs } = await payload.find({
        collection: 'pages',
        where: { id: { in: pages.map(({ id }) => id) } },
        depth: 0,
        pagination: false,
        sort: 'id',
      })
      return docs.map(({ id, parent }) => ({ id, parent: parent ?? null }))
    }
    const hangFrom = (id: number, parent: number, draft = false) =>
      payload.update({ collection: 'pages', id, data: { parent }, draft })
    const insideMessage = (slug: string) =>
      `Esta página tiene 1 página dentro: «Página ${PREFIX}-${slug}». Sácala de ella antes de borrarla.`

    // Payload recorre la selección de la más nueva a la más vieja: el orden de crearlas lo cambia.
    it.each(['la de arriba', 'las de dentro'])(
      'se borra con todas las que tiene dentro, creada antes %s',
      async (first) => {
        const slug = first === 'la de arriba' ? 'lote-a' : 'lote-b'
        const pages: { id: number }[] = []
        if (first === 'la de arriba') {
          const parent = await create(`${slug}-madre`)
          pages.push(parent, await create(`${slug}-1`, parent.id))
          pages.push(await create(`${slug}-2`, parent.id, 'draft'))
        } else {
          pages.push(await create(`${slug}-1`), await create(`${slug}-2`, undefined, 'draft'))
          const parent = await create(`${slug}-madre`)
          await hangFrom(pages[0]!.id, parent.id)
          await hangFrom(pages[1]!.id, parent.id, true)
          pages.push(parent)
        }

        const result = await removeAll(pages, editor)
        expect(result.errors).toEqual([])
        expect(result.docs).toHaveLength(3)
        expect(await remaining(pages)).toEqual([])
      },
    )

    it('con una de dentro sin seleccionar, la de arriba se queda y el mensaje nombra esa', async () => {
      const parent = await create('lote-parcial')
      const chosen = await create('lote-parcial-1', parent.id)
      const other = await create('lote-parcial-2', parent.id)

      const result = await removeAll([parent, chosen])
      expect(result.errors).toEqual([
        { id: parent.id, isPublic: true, message: insideMessage('lote-parcial-2') },
      ])
      expect(result.docs.map(({ id }) => id)).toEqual([chosen.id])
      expect(await remaining([parent, chosen, other])).toEqual([
        { id: parent.id, parent: null },
        { id: other.id, parent: parent.id },
      ])
    })

    it('con varios niveles, si una no se puede borrar, tampoco las que la llevan dentro', async () => {
      const top = await create('lote-nivel-1')
      const middle = await create('lote-nivel-2', top.id)
      const bottom = await create('lote-nivel-3', middle.id)

      const result = await removeAll([top, middle])
      expect(result.docs).toEqual([])
      expect(result.errors.map(({ message }) => message).sort()).toEqual([
        insideMessage('lote-nivel-2'),
        insideMessage('lote-nivel-3'),
      ])
      expect(await remaining([top, middle, bottom])).toEqual([
        { id: top.id, parent: null },
        { id: middle.id, parent: top.id },
        { id: bottom.id, parent: middle.id },
      ])

      expect((await removeAll([top, middle, bottom])).errors).toEqual([])
      expect(await remaining([top, middle, bottom])).toEqual([])
    })

    it('una de dentro que el editor no puede borrar deja la de arriba', async () => {
      const parent = await create('lote-importada')
      const imported = await create('lote-importada-1', parent.id)
      await payload.update({
        collection: 'pages',
        id: imported.id,
        data: { importSnapshot: { title: 'Página importada' } },
      })

      const result = await removeAll([parent, imported], editor)
      expect(result.docs).toEqual([])
      expect(result.errors.map(({ message }) => message)).toEqual([
        insideMessage('lote-importada-1'),
      ])
      expect(await remaining([parent, imported])).toEqual([
        { id: parent.id, parent: null },
        { id: imported.id, parent: parent.id },
      ])
    })

    it('una de dentro que otra persona tiene abierta deja la de arriba', async () => {
      const parent = await create('lote-abierta')
      const open = await create('lote-abierta-1', parent.id)
      await payload.create({
        collection: 'payload-locked-documents',
        data: {
          document: { relationTo: 'pages', value: open.id },
          user: { relationTo: 'users', value: editor.id },
        },
      })

      // El panel no se salta el bloqueo.
      const result = await removeAll([parent, open], admin, { overrideLock: false })
      expect(result.docs).toEqual([])
      expect(result.errors.find(({ id }) => id === parent.id)?.message).toBe(
        insideMessage('lote-abierta-1'),
      )
      expect(await remaining([parent, open])).toEqual([
        { id: parent.id, parent: null },
        { id: open.id, parent: parent.id },
      ])
    })

    it('no deja permiso para un borrado suelto que venga después en la misma petición', async () => {
      const parent = await create('lote-despues')
      const child = await create('lote-despues-1', parent.id)
      const other = await create('lote-despues-2', parent.id)
      const req = await createLocalReq({ user: admin }, payload)

      await removeAll([parent, child], admin, { req })
      await hangFrom(other.id, parent.id)
      await expect(
        payload.delete({ collection: 'pages', id: parent.id, req, overrideAccess: false }),
      ).rejects.toThrow(insideMessage('lote-despues-2'))
    })
  })
})

describe('las capturas de una página', () => {
  it('una imagen que sale en el cuerpo de una página no se puede borrar', async () => {
    const image = await payload.create({
      collection: 'media',
      data: { alt: 'Captura de una página de prueba' },
      file: tinyPng(),
      overrideAccess: true,
    })
    const used = await payload.create({
      collection: 'pages',
      data: {
        ...page(`${PREFIX}-con-captura`),
        body: [{ blockType: 'image', image: image.id }],
        _status: 'published',
      },
      overrideAccess: true,
    })
    await expect(
      payload.delete({ collection: 'media', id: image.id, user: admin, overrideAccess: false }),
    ).rejects.toThrow(`Página ${PREFIX}-con-captura`)
    await payload.delete({ collection: 'pages', id: used.id, overrideAccess: true })
    await payload.delete({ collection: 'media', id: image.id, overrideAccess: true })
  })
})

describe('el slug de las páginas', () => {
  it('no puede ser el de una guía, ni una guía el de una página', async () => {
    await payload.create({
      collection: 'quest-guides',
      data: { title: 'Guía de prueba', slug: `${PREFIX}-guia`, _status: 'published' },
      overrideAccess: true,
    })
    await expect(
      payload.create({
        collection: 'pages',
        data: page(`${PREFIX}-guia`),
        user: editor,
        overrideAccess: false,
      }),
    ).rejects.toBeInstanceOf(ValidationError)

    await payload.create({
      collection: 'pages',
      data: { ...page(`${PREFIX}-ocupada`), _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    await expect(
      payload.create({
        collection: 'quest-guides',
        data: { title: 'Otra guía', slug: `${PREFIX}-ocupada` },
        overrideAccess: true,
      }),
    ).rejects.toBeInstanceOf(ValidationError)
  })

  it('una ruta del sitio no vale como slug', async () => {
    await expect(
      payload.create({
        collection: 'pages',
        data: page('checklists'),
        user: editor,
        overrideAccess: false,
      }),
    ).rejects.toBeInstanceOf(ValidationError)
  })
})

describe('lo que lee el sitio', () => {
  it('la página del slug, con su página superior para las migas', async () => {
    const parent = await payload.create({
      collection: 'pages',
      data: { ...page(`${PREFIX}-emotes`), _status: 'published' },
      overrideAccess: true,
    })
    await payload.create({
      collection: 'pages',
      data: { ...page(`${PREFIX}-emote`), parent: parent.id, _status: 'published' },
      overrideAccess: true,
    })
    const found = await readSitePage(payload, `${PREFIX}-emote`)
    expect(found?.parent).toMatchObject({
      title: `Página ${PREFIX}-emotes`,
      slug: `${PREFIX}-emotes`,
      state: 'published',
    })
    expect(await readSitePage(payload, `${PREFIX}-no-existe`)).toBeNull()
  })

  it('una En preparación se lee igual: /<slug> la lleva a Squarespace', async () => {
    await payload.create({
      collection: 'pages',
      data: {
        ...page(`${PREFIX}-legal`, 'preparing'),
        legacyHref: 'https://www.torrentearcano.com/aviso-legal',
        _status: 'published',
      },
      overrideAccess: true,
    })
    const found = await readSitePage(payload, `${PREFIX}-legal`)
    expect(found).toMatchObject({ state: 'preparing' })

    const nav = pageNavItems(await readPageNav(payload)).filter((item) =>
      item.slug.startsWith(PREFIX),
    )
    expect(nav).toContainEqual({
      name: `Página ${PREFIX}-legal`,
      slug: `${PREFIX}-legal`,
      href: 'https://www.torrentearcano.com/aviso-legal',
      legacy: true,
    })
    // Los borradores no salen en el pie ni en la búsqueda.
    expect(nav.map((item) => item.slug)).not.toContain(`${PREFIX}-borrador`)
  })

  it('un enlace interno a otra página En preparación lleva a su página de Squarespace', async () => {
    const target = await payload.create({
      collection: 'pages',
      data: {
        ...page(`${PREFIX}-destino`, 'preparing'),
        legacyHref: 'https://www.torrentearcano.com/destino',
        _status: 'published',
      },
      overrideAccess: true,
    })
    const link = {
      type: 'link',
      version: 3,
      fields: {
        linkType: 'internal',
        newTab: false,
        doc: { relationTo: 'pages', value: target.id },
      },
      children: [
        {
          type: 'text',
          version: 1,
          text: 'destino',
          format: 0,
          detail: 0,
          mode: 'normal',
          style: '',
        },
      ],
      direction: null,
      format: '',
      indent: 0,
    }
    const content = {
      root: {
        type: 'root',
        version: 1,
        direction: null,
        format: '',
        indent: 0,
        children: [
          {
            type: 'paragraph',
            version: 1,
            direction: null,
            format: '',
            indent: 0,
            children: [link],
          },
        ],
      },
    }
    await payload.create({
      collection: 'pages',
      data: {
        ...page(`${PREFIX}-con-enlace`),
        body: [{ blockType: 'richText', content }],
        _status: 'published',
      } as never,
      overrideAccess: true,
    })
    const found = await readSitePage(payload, `${PREFIX}-con-enlace`)
    const block = found?.body?.[0] as { content: typeof content } | undefined
    const stored = block?.content.root.children[0]?.children[0] as typeof link | undefined
    expect(linkHref(stored?.fields as Parameters<typeof linkHref>[0])).toBe(
      'https://www.torrentearcano.com/destino',
    )
  })
})
