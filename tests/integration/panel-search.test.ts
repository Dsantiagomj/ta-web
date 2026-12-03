import type { Payload, PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { panelSearchEndpoint, readPanelSearch, SEARCH_MAX_LENGTH } from '@/endpoints/panel-search'
import type { PanelSearchResponse } from '@/lib/admin/panel-search'
import type { Quest, User } from '@/payload-types'

import { createPanelUser, startPayload } from './payload'

// S2: la búsqueda del panel lee de la base de verdad, como la cuenta del panel: borradores
// incluidos, sin tildes, con las misiones sin guía, y solo lo que esa cuenta puede leer.
// La base la comparten todos los archivos: se busca por una palabra que solo existe aquí.

const PREFIX = 'busqueda-panel-prueba'
const WORD = 'zafiroquemado'
const DOFUS_IDS = [987_001, 987_002]
let payload: Payload
let editor: User
let guided: Quest
let unguided: Quest
let pageId: number

async function clean() {
  await payload.delete({ collection: 'quest-guides', where: { slug: { like: PREFIX } } })
  await payload.delete({ collection: 'achievement-pages', where: { slug: { like: PREFIX } } })
  await payload.delete({ collection: 'quests', where: { dofusId: { in: DOFUS_IDS } } })
}

const group = (response: PanelSearchResponse, id: string) =>
  response.groups.find((candidate) => candidate.id === id)

const search = (query: string) => readPanelSearch(payload, editor, query)

beforeAll(async () => {
  payload = await startPayload()
  editor = await createPanelUser(payload, 'editor')
  await clean()
  guided = await payload.create({
    collection: 'quests',
    data: { dofusId: DOFUS_IDS[0]!, name: `Misión ${WORD} con guía` },
  })
  unguided = await payload.create({
    collection: 'quests',
    data: { dofusId: DOFUS_IDS[1]!, name: `Misión ${WORD} sin guía` },
  })
  const page = await payload.create({
    collection: 'achievement-pages',
    data: {
      name: `Logro ${WORD}`,
      slug: `${PREFIX}-logro`,
      state: 'preparing',
      quests: [{ quests: [guided.id] }, { quests: [unguided.id] }],
    },
    draft: true,
    overrideAccess: false,
    user: editor,
  })
  pageId = page.id
  // Una guía solo en borrador: nunca publicada, pero ya es la guía de su misión.
  await payload.create({
    collection: 'quest-guides',
    data: { title: `Guía ${WORD} borrador`, slug: `${PREFIX}-guia`, quest: guided.id },
    draft: true,
    overrideAccess: false,
    user: editor,
  })
})

afterAll(async () => {
  await clean()
  await payload.destroy()
})

/** Una petición mínima al endpoint, con la cuenta o sin ella. */
const call = (user: User | null, q: string) =>
  panelSearchEndpoint.handler({
    payload,
    user,
    searchParams: new URLSearchParams({ q }),
  } as unknown as PayloadRequest)

describe('GET /api/panel-search', () => {
  it('se niega sin una cuenta del panel', async () => {
    const response = await call(null, WORD)
    expect(response.status).toBe(401)
    expect(await response.text()).not.toContain(WORD)
  })

  it('con una cuenta devuelve los grupos', async () => {
    const response = await call(editor, WORD)
    expect(response.status).toBe(200)
    const body = (await response.json()) as PanelSearchResponse
    expect(body.groups.map((candidate) => candidate.id)).toContain('achievement-pages')
  })

  // Las pruebas que propuso la verificación independiente: entradas raras y largas.
  it('ignora una «q» con corchetes: solo salen los atajos', async () => {
    const response = await panelSearchEndpoint.handler({
      payload,
      user: editor,
      searchParams: new URLSearchParams([['q[]', WORD]]),
    } as unknown as PayloadRequest)
    expect(response.status).toBe(200)
    const body = (await response.json()) as PanelSearchResponse
    expect(body.query).toBe('')
    expect(JSON.stringify(body)).not.toContain(WORD)
  })

  it('recorta una consulta larga', async () => {
    const response = await call(editor, 'x'.repeat(500))
    const body = (await response.json()) as PanelSearchResponse
    expect(body.query).toHaveLength(SEARCH_MAX_LENGTH)
  })

  it('los caracteres especiales no rompen nada ni encuentran de más', async () => {
    const response = await call(editor, "' OR 1=1-- %\\ **")
    expect(response.status).toBe(200)
    const body = (await response.json()) as PanelSearchResponse
    expect(body.groups.every((candidate) => candidate.id === 'create')).toBe(true)
  })
})

describe('readPanelSearch', () => {
  it('encuentra borradores, sin tildes ni mayúsculas y con todas las palabras', async () => {
    const response = await search(`GUIA ${WORD.toUpperCase()} borrador`)
    const guides = group(response, 'quest-guides')!
    expect(guides.label).toBe('Guías de misiones')
    expect(guides.results).toHaveLength(1)
    expect(guides.results[0]).toMatchObject({
      label: `Guía ${WORD} borrador`,
      detail: `Logro ${WORD}, paso 1 · Borrador`,
    })
    expect(guides.results[0]!.href).toMatch(/^\/admin\/collections\/quest-guides\/\d+$/)

    // Una palabra que no está en el título ni en la segunda línea lo descarta.
    const none = await search(`${WORD} inexistente`)
    expect(group(none, 'quest-guides')).toBeUndefined()
  })

  it('el logro sale con su estado y la dirección de su edición', async () => {
    const achievements = group(await search(`logro ${WORD}`), 'achievement-pages')!
    expect(achievements.results[0]).toMatchObject({
      label: `Logro ${WORD}`,
      detail: 'Borrador',
      href: `/admin/collections/achievement-pages/${pageId}`,
    })
  })

  // Producción tiene más de mil guías: con un tope por colección, las que caían después por
  // orden alfabético no salían, y sus misiones aparecían como «Misiones sin guía».
  it('lee todos los títulos de cada colección, sin tope', async () => {
    const find = vi.spyOn(payload, 'find')
    try {
      await search(WORD)
      const reads = find.mock.calls
        .map(([options]) => options)
        .filter((options) => options.collection !== 'quests')
      expect(reads.map((options) => options.collection)).toContain('quest-guides')
      for (const options of reads) expect(options.limit, options.collection).toBe(0)
    } finally {
      find.mockRestore()
    }
  })

  it('«Misiones sin guía» trae solo la misión de un logro que ninguna guía tiene', async () => {
    const missing = group(await search(WORD), 'unguided')!
    expect(missing.label).toBe('Misiones sin guía')
    expect(missing.results).toHaveLength(1)
    expect(missing.results[0]).toMatchObject({
      label: `Misión ${WORD} sin guía`,
      detail: `Logro ${WORD}, paso 2`,
      href: `/admin/collections/achievement-pages/${pageId}`,
    })
    expect(unguided.id).not.toBe(guided.id)
  })

  it('sin consulta solo salen los atajos, y con «nueva guia» solo los de crear una guía', async () => {
    const empty = await search('')
    expect(empty.groups.map((candidate) => candidate.id)).toEqual(['create', 'go'])
    expect(group(empty, 'create')!.results[0]!.href).toBe('/admin/collections/quest-guides/create')

    const created = group(await search('nueva guia'), 'create')!
    expect(created.results.map((item) => item.label)).toEqual([
      'Nueva guía de misión',
      'Nueva guía de Dofus',
    ])
  })

  it('solo devuelve lo que la cuenta puede leer', async () => {
    const config = payload.collections['quest-guides']!.config
    const original = config.access.read
    config.access.read = () => false
    try {
      const response = await search(WORD)
      expect(group(response, 'quest-guides')).toBeUndefined()
      // Sin leer las guías no se sabe qué misiones tienen guía: tampoco se listan las que faltan.
      expect(group(response, 'unguided')).toBeUndefined()
      expect(group(response, 'achievement-pages')).toBeDefined()
    } finally {
      config.access.read = original
    }
    expect(group(await search(WORD), 'quest-guides')).toBeDefined()
  })
})
