import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.hoisted(() => vi.fn())
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  revalidateTag,
}))

import { PAGES_TAG } from '@/lib/pages/cache'
import { dataTag, docTag, SITEMAP_TAG } from '@/lib/site/doc-tag'
import type { User } from '@/payload-types'

import { createPanelUser, startPayload } from './payload'

// Lo que caduca cada guardado del panel, con Payload y Postgres de verdad
// (src/collections/public-change.ts): un borrador guarda solo versiones y la fila publicada
// sigue igual, así que no caduca nada; un cambio publicado de campos propios caduca solo esa
// página; lo que leen otras páginas, esas y las listas que lo enseñan.

let payload: Payload
let editor: User

const SLUG = 'prueba-caducar-pagina'

const expired = () => revalidateTag.mock.calls.map(([tag]) => tag as string)
const sorted = (tags: string[]) => [...tags].sort()
// Lo que enseñan las demás páginas sueltas (sus migas y enlaces) y las listas (el pie, la
// búsqueda): un título, publicarla o despublicarla.
const SHARED = sorted([docTag('pages', SLUG), dataTag('pages'), SITEMAP_TAG, PAGES_TAG])

async function cleanUp() {
  await payload.delete({
    collection: 'pages',
    where: { slug: { like: SLUG } },
    overrideAccess: true,
  })
}

beforeAll(async () => {
  payload = await startPayload()
  await cleanUp()
  editor = await createPanelUser(payload, 'editor')
})

afterAll(async () => {
  await cleanUp()
})

beforeEach(() => revalidateTag.mockReset())

describe('caducar lo publicado de una página suelta', () => {
  let id: number

  const update = (data: Record<string, unknown>, draft: boolean) =>
    payload.update({
      collection: 'pages',
      id,
      data,
      draft,
      user: editor,
      overrideAccess: false,
    })

  it('crearla publicada caduca su lista: sale en el pie y la búsqueda', async () => {
    const created = await payload.create({
      collection: 'pages',
      data: { title: 'Página de prueba', slug: SLUG, state: 'published', _status: 'published' },
      user: editor,
      overrideAccess: false,
    })
    id = created.id
    expect(expired()).toContain(PAGES_TAG)
  })

  it('guardar un borrador no caduca nada, ni el primero ni los siguientes', async () => {
    await update({ seo: { metaDescription: 'Borrador uno' } }, true)
    await update({ seo: { metaDescription: 'Borrador dos' }, title: 'Otro título' }, true)
    expect(expired()).toEqual([])
  })

  it('publicar un cambio de campos propios caduca solo esa página y el sitemap', async () => {
    // Como el botón Publicar del panel: con _status. Sin él, Payload toma el estado del último
    // borrador y la despublica. El último borrador cambió el título: se vuelve al publicado.
    await update(
      { seo: { metaDescription: 'Publicada' }, title: 'Página de prueba', _status: 'published' },
      false,
    )
    expect(expired()).toEqual([docTag('pages', SLUG), SITEMAP_TAG])
  })

  it('publicar un título nuevo caduca las páginas sueltas y su lista', async () => {
    await update({ title: 'Página de prueba nueva', _status: 'published' }, false)
    expect(sorted(expired())).toEqual(SHARED)
  })

  it('despublicarla caduca las páginas sueltas y su lista', async () => {
    await update({ _status: 'draft' }, false)
    expect(sorted(expired())).toEqual(SHARED)
  })

  it('borrar una página sin publicar no caduca nada', async () => {
    await payload.delete({ collection: 'pages', id, user: editor, overrideAccess: true })
    expect(expired()).toEqual([])
  })
})
