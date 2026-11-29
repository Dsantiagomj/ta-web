import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { readSlugRedirects } from '@/lib/redirects/queries'
import { redirectTarget } from '@/lib/redirects/slug-redirects'

import { fixLostLetterSlugs, type LostLetterSlug } from '../../scripts/slugs/lost-letter-slugs'
import { startPayload } from './payload'

// Los slugs que Squarespace dejó sin «ñ» (doña → doa): el informe los encuentra comparando con
// el título, y --apply los cambia a la forma con «n». La dirección vieja sigue llevando a la
// página: lo publicado deja su fila en redirects (el hook de publicar) y ninguna fila acaba en
// cadena. Lo que nunca se publicó se deja: su fila llevaría a una página que aún no existe.

let payload: Payload

const PREFIX = 'enie-'

async function cleanUp() {
  const own = { slug: { like: PREFIX } }
  await payload.delete({ collection: 'quest-guides', where: own })
  await payload.delete({ collection: 'pages', where: own })
  await payload.delete({ collection: 'achievement-groups', where: own })
  await payload.delete({
    collection: 'redirects',
    where: { or: [{ from: { like: PREFIX } }, { to: { like: PREFIX } }] },
  })
}

/** Las filas de redirects que tocan las pruebas, como «from → to». */
async function rows(): Promise<string[]> {
  const { docs } = await payload.find({
    collection: 'redirects',
    where: { or: [{ from: { like: PREFIX } }, { to: { like: PREFIX } }] },
    pagination: false,
    sort: 'from',
  })
  return docs.map((doc) => `${doc.from} → ${doc.to}`)
}

const guide = (title: string, slug: string, status: 'published' | 'draft' = 'published') =>
  payload.create({
    collection: 'quest-guides',
    data: { title, slug, _status: status },
    draft: status === 'draft',
  })

const mine = (found: LostLetterSlug[]) => found.filter((item) => item.slug.startsWith(PREFIX))

const run = async (apply: boolean, only?: string[]) =>
  fixLostLetterSlugs(payload, { apply, ...(only && { only }) })

beforeAll(async () => {
  payload = await startPayload()
})

beforeEach(cleanUp)

afterAll(async () => {
  await cleanUp()
  await payload.destroy()
})

describe('el informe', () => {
  it('lista el slug sin «ñ» con su forma corregida y no cambia nada', async () => {
    await guide('Enie la camarera doña Claudia', 'enie-la-camarera-doa-claudia')
    const result = await run(false)
    expect(mine(result.found)).toMatchObject([
      {
        collection: 'quest-guides',
        slug: 'enie-la-camarera-doa-claudia',
        fixed: 'enie-la-camarera-dona-claudia',
        letters: ['ñ'],
        state: 'published',
        conflict: null,
      },
    ])
    const { docs } = await payload.find({
      collection: 'quest-guides',
      where: { slug: { like: PREFIX } },
    })
    expect(docs.map((doc) => doc.slug)).toEqual(['enie-la-camarera-doa-claudia'])
    expect(await rows()).toEqual([])
  })

  it('no lista un slug elegido a mano sin la palabra que perdió la letra', async () => {
    await guide('Enie la camarera doña Claudia', 'enie-camarera-claudia')
    expect(mine((await run(false)).found)).toEqual([])
  })

  it('avisa si la forma corregida ya la usa otra página', async () => {
    await guide('Enie la camarera doña Claudia', 'enie-la-camarera-doa-claudia')
    await guide('Otra', 'enie-la-camarera-dona-claudia')
    const [item] = mine((await run(true)).found)
    expect(item?.conflict).toMatch(/enie-la-camarera-dona-claudia/)
    const { docs } = await payload.find({
      collection: 'quest-guides',
      where: { slug: { equals: 'enie-la-camarera-doa-claudia' } },
    })
    expect(docs).toHaveLength(1)
  })
})

describe('--apply', () => {
  it('una página publicada se publica con el slug nuevo y la vieja redirige a ella', async () => {
    const created = await guide('Enie la camarera doña Claudia', 'enie-la-camarera-doa-claudia')
    await run(true)
    const saved = await payload.findByID({ collection: 'quest-guides', id: created.id })
    expect(saved).toMatchObject({ slug: 'enie-la-camarera-dona-claudia', _status: 'published' })
    expect(await rows()).toEqual(['enie-la-camarera-doa-claudia → enie-la-camarera-dona-claudia'])
    // La URL vieja de Squarespace llega en un salto, sin cadena.
    const table = new Map(await readSlugRedirects(payload))
    expect(redirectTarget(table, 'enie-la-camarera-doa-claudia')).toBe(
      'enie-la-camarera-dona-claudia',
    )
  })

  it('una fila que llevaba al slug viejo pasa a llevar al nuevo: sin cadenas', async () => {
    await guide('Enie la camarera doña Claudia', 'enie-la-camarera-doa-claudia')
    await payload.create({
      collection: 'redirects',
      data: { from: 'enie-camarera-vieja', to: 'enie-la-camarera-doa-claudia' },
    })
    await run(true)
    expect(await rows()).toEqual([
      'enie-camarera-vieja → enie-la-camarera-dona-claudia',
      'enie-la-camarera-doa-claudia → enie-la-camarera-dona-claudia',
    ])
  })

  it('lo que nunca se publicó se lista pero se deja, sin fila', async () => {
    const created = await guide('Enie el año del niño', 'enie-el-ao-del-nio', 'draft')
    const [item] = mine((await run(true)).found)
    expect(item).toMatchObject({ state: 'draft', fixed: 'enie-el-ano-del-nino' })
    const saved = await payload.findByID({
      collection: 'quest-guides',
      id: created.id,
      draft: true,
    })
    expect(saved.slug).toBe('enie-el-ao-del-nio')
    expect(await rows()).toEqual([])
  })

  it('con un borrador pendiente cambia el borrador; la web sigue igual hasta publicarlo', async () => {
    const created = await guide('Enie la camarera doña Claudia', 'enie-la-camarera-doa-claudia')
    await payload.update({
      collection: 'quest-guides',
      id: created.id,
      data: { body: [] },
      draft: true,
    })
    const [item] = mine((await run(true)).found)
    expect(item?.state).toBe('pending-draft')
    const live = await payload.findByID({ collection: 'quest-guides', id: created.id })
    expect(live.slug).toBe('enie-la-camarera-doa-claudia')
    const draft = await payload.findByID({
      collection: 'quest-guides',
      id: created.id,
      draft: true,
    })
    expect(draft.slug).toBe('enie-la-camarera-dona-claudia')
    expect(await rows()).toEqual([])
    // Al publicar el borrador, el hook mueve la dirección.
    await payload.update({
      collection: 'quest-guides',
      id: created.id,
      data: { _status: 'published' },
    })
    expect(await rows()).toEqual(['enie-la-camarera-doa-claudia → enie-la-camarera-dona-claudia'])
  })

  it('un metalogro cambia de slug sin fila: su slug es un ancla', async () => {
    const group = await payload.create({
      collection: 'achievement-groups',
      data: {
        name: 'Enie montaña de los Koalaks',
        slug: 'enie-montaa-de-los-koalaks',
        section: 'zones',
        state: 'published',
        _status: 'published',
      },
    })
    await run(true)
    const saved = await payload.findByID({ collection: 'achievement-groups', id: group.id })
    expect(saved.slug).toBe('enie-montana-de-los-koalaks')
    expect(await rows()).toEqual([])
  })

  it('con --only cambia solo los slugs de la lista', async () => {
    await guide('Enie la camarera doña Claudia', 'enie-la-camarera-doa-claudia')
    await guide('Enie el año del niño', 'enie-el-ao-del-nio')
    await run(true, ['enie-el-ao-del-nio'])
    const { docs } = await payload.find({
      collection: 'quest-guides',
      where: { slug: { like: PREFIX } },
      sort: 'slug',
    })
    expect(docs.map((doc) => doc.slug)).toEqual([
      'enie-el-ano-del-nino',
      'enie-la-camarera-doa-claudia',
    ])
  })

  it('repetirlo no cambia nada', async () => {
    await guide('Enie la camarera doña Claudia', 'enie-la-camarera-doa-claudia')
    await run(true)
    const again = await run(true)
    expect(mine(again.found)).toEqual([])
    expect(await rows()).toEqual(['enie-la-camarera-doa-claudia → enie-la-camarera-dona-claudia'])
  })
})
