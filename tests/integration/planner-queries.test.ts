import { randomUUID } from 'node:crypto'

import { inArray } from '@payloadcms/db-postgres/drizzle'
import { testUtils } from 'better-auth/plugins'
import type { Payload } from 'payload'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { GET } from '@/app/(frontend)/api/planificador/route'
import { mediaImageAsset } from '@/lib/media/image-asset'
import { createMemberAuth } from '@/lib/members/auth'
import { ensureDefaultProfile } from '@/lib/members/profiles'
import { member, memberEntitlement } from '@/lib/members/schema'
import { handlePlannerGet, type PlannerHttpDeps } from '@/lib/planner/http'
import { buildPlannerData } from '@/lib/planner/queries'

import { startPayload, tinyPng } from './payload'

// Planificador de Dofus (PREM-10, T2): lo que el servidor manda a la isla, leído como un
// visitante (solo lo publicado, con las correcciones de Torre) y quién puede pedirlo.

const SECRET = 'secreto-de-pruebas-de-integracion-de-miembros-0123456789'
const ORIGIN = 'http://localhost:3000'
const NOW = 1_800_000_000_000

let payload: Payload
let auth: ReturnType<typeof newAuth>
const created: string[] = []
const media = { egg: 0, boss: 0, dungeon: 0, npc: 0, item: 0 }
// Los objetos de la guía de Alfa (lista de compras, PREM-11), por nombre.
const itemIds: Record<string, number> = {}

/** Como la manda el planificador: sin el original del visor, que solo pesa en el JSON. */
const small = (value: unknown) => {
  const asset = mediaImageAsset(value as never)
  if (!asset) return null
  const { original: _original, ...rest } = asset
  return rest
}
const ids = { d1: 0, d2: 0, d3: 0, d4: 0, d5: 0 }

function newAuth() {
  return createMemberAuth(payload.db.drizzle, {
    env: { BETTER_AUTH_SECRET: SECRET, BETTER_AUTH_URL: ORIGIN },
    plugins: [testUtils()],
  })
}

async function cleanUp() {
  await payload.delete({ collection: 'dofus-guides', where: { slug: { like: 'prueba-pl' } } })
  await payload.delete({ collection: 'achievement-pages', where: { slug: { like: 'prueba-pl' } } })
  await payload.delete({ collection: 'achievements', where: { dofusId: { in: [931101] } } })
  await payload.delete({ collection: 'quest-guides', where: { slug: { like: 'prueba-pl' } } })
  await payload.delete({
    collection: 'quests',
    where: { dofusId: { in: [931001, 931002, 931003, 931004, 931006] } },
  })
  await payload.delete({ collection: 'npcs', where: { dofusId: { in: [931801, 931802] } } })
  await payload.delete({ collection: 'subareas', where: { dofusId: { in: [931901, 931902] } } })
  await payload.delete({
    collection: 'dungeons',
    where: { dofusId: { in: [931301, 931303, 931304, 931306, 931311, 931312] } },
  })
  await payload.delete({
    collection: 'monsters',
    where: { dofusId: { in: [931302, 931305, 931307, 931321, 931322] } },
  })
  await payload.delete({
    collection: 'items',
    where: { dofusId: { in: [932001, 932002, 932003, 932004, 932005, 932006, 932007] } },
  })
  await payload.delete({ collection: 'media', where: { alt: { like: 'Plprueba' } } })
}

async function image(alt: string) {
  return (await payload.create({ collection: 'media', data: { alt }, file: tinyPng() })).id
}

/** Un texto de Torre como lo guarda el panel (Lexical), para las notas de Necesitarás de un Dofus. */
const richText = (value: string) => ({
  root: {
    type: 'root',
    direction: null,
    format: '',
    indent: 0,
    version: 1,
    children: [
      {
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        children: [{ type: 'text', text: value, format: 0, version: 1 }],
      },
    ],
  },
})
const needNote = (line: string) =>
  ({ blockType: 'needNote' as const, text: richText(line) }) as never

/** Una nota de Necesitarás por línea, como las guarda el panel (summary.needs.notes). */
const notes = (...lines: string[]) => lines.join('\n')

async function newMember(plan: 'free' | 'premium') {
  const { test } = await auth.$context
  const id = randomUUID()
  const saved = await test.saveUser(
    test.createUser({ id, email: `planificador-${id}@torrentearcano.test`, name: 'Aventurera' }),
  )
  created.push(saved.id)
  if (plan === 'premium') {
    await payload.db.drizzle.insert(memberEntitlement).values({
      memberId: saved.id,
      source: 'manual',
      plan: 'beta',
      status: 'active',
      currentPeriodEnd: null,
    })
  }
  const headers = await test.getAuthHeaders({ userId: saved.id })
  await ensureDefaultProfile(saved.id, payload.db.drizzle)
  return { headers }
}

const deps = (): PlannerHttpDeps => ({
  auth,
  db: payload.db.drizzle,
  now: () => NOW,
  read: () => buildPlannerData(payload),
})

const get = (headers?: Headers) =>
  handlePlannerGet(new Request(`${ORIGIN}/api/planificador`, { headers }), deps())

const previousFlag = process.env.MEMBERS_ENABLED

beforeAll(async () => {
  payload = await startPayload()
  auth = newAuth()
  await cleanUp()
  media.egg = await image('Huevo Plprueba')
  media.boss = await image('Jefe Plprueba')
  media.dungeon = await image('Mazmorra Plprueba')
  media.npc = await image('Pnj Plprueba')
  media.item = await image('Objeto Plprueba')

  // Los objetos que pide Alfa: recursos, un objeto de misión, dos equipables, uno que Torre
  // ocultó y uno que solo nombra una nota.
  const item = async (
    dofusId: number,
    name: string,
    superTypeId: number,
    extra: Record<string, unknown> = {},
  ) => {
    itemIds[name] = (
      await payload.create({
        collection: 'items',
        data: { dofusId, name, superTypeId, image: media.item, ...extra } as never,
      })
    ).id
  }
  await item(932001, 'Madera Plprueba', 9)
  await item(932002, 'Carta Plprueba', 14)
  await item(932003, 'Anillo Plprueba', 1)
  await item(932004, 'Amuleto Plprueba', 1)
  await item(932005, 'Tela Plprueba', 9)
  await item(932006, 'Oculto Plprueba', 9, { correction: { hidden: true } })
  await item(932007, 'Cuerda Plprueba', 9)

  // Tres mazmorras: una con la imagen de su jefe, una con la suya corregida por Torre, y una
  // que solo se elige a mano.
  const boss = await payload.create({
    collection: 'monsters',
    data: { dofusId: 931302, name: 'Jefe Plprueba', image: media.boss },
  })
  const create = (dofusId: number, name: string, extra: Record<string, unknown> = {}) =>
    payload.create({
      collection: 'dungeons',
      data: { dofusId, name, ...extra } as never,
    })
  ids.d1 = (await create(931301, 'Antro Uno Plprueba', { bosses: [boss.id], level: 50 })).id
  // Sin jefe, una mazmorra no casa por su nombre: esta lleva un jefe sin imagen.
  const bossless = await payload.create({
    collection: 'monsters',
    data: { dofusId: 931305, name: 'Guardián Plprueba' },
  })
  ids.d2 = (
    await create(931303, 'Cripta Dos Plprueba', {
      bosses: [bossless.id],
      correction: { image: media.dungeon },
    })
  ).id
  ids.d3 = (await create(931304, 'Sótano Tres Plprueba')).id
  // Una que Torre ocultó: su nota no casa con ella.
  const hiddenBoss = await payload.create({
    collection: 'monsters',
    data: { dofusId: 931307, name: 'Jefe Oculto Plprueba' },
  })
  await create(931306, 'Cueva Oculta Plprueba', {
    bosses: [hiddenBoss.id],
    correction: { hidden: true },
  })

  // Dos para los rangos de nivel de un Dofus: una con la imagen de su jefe, otra sin nivel.
  const bossFour = await payload.create({
    collection: 'monsters',
    data: { dofusId: 931321, name: 'Jefe Cuatro Plprueba', image: media.boss },
  })
  const bossFive = await payload.create({
    collection: 'monsters',
    data: { dofusId: 931322, name: 'Jefe Cinco Plprueba' },
  })
  ids.d4 = (await create(931311, 'Fosa Cuatro Plprueba', { bosses: [bossFour.id], level: 100 })).id
  ids.d5 = (await create(931312, 'Torre Cinco Plprueba', { bosses: [bossFive.id] })).id

  await payload.create({
    collection: 'subareas',
    data: { dofusId: 931901, name: 'Subzona Alfa', areaName: 'Zona Alfa Plprueba' } as never,
  })
  await payload.create({
    collection: 'subareas',
    data: { dofusId: 931902, name: 'Subzona Delta', areaName: 'Zona Delta Plprueba' } as never,
  })
  await payload.create({
    collection: 'npcs',
    data: { dofusId: 931801, name: 'Meriana Plprueba', renderRight: media.npc },
  })
  // Un PNJ que Torre ocultó: la misión sale sin su nombre ni su cara.
  await payload.create({
    collection: 'npcs',
    data: {
      dofusId: 931802,
      name: 'Oculto Plprueba',
      renderRight: media.npc,
      correction: { hidden: true },
    },
  })

  // Alfa y Beta piden la misma mazmorra (Beta, además, una elegida a mano); Gama tiene un
  // prerrequisito fuera de los dos Dofus; Épsilon es la alternativa de Beta, con un PNJ y una
  // mazmorra que Torre ocultó.
  const quest = (dofusId: number, name: string, extra: Record<string, unknown> = {}) =>
    payload.create({ collection: 'quests', data: { dofusId, name, ...extra } as never })
  const delta = await quest(931004, 'Delta', {
    levelMin: 50,
    startPositions: [{ subAreaId: 931902, x: 7, y: 8 }],
  })
  const alfa = await quest(931001, 'Alfa', {
    levelMin: 100,
    startPositions: [{ npcId: 931801, subAreaId: 931901, x: 3, y: -4 }],
    // Se queda el Amuleto (objetivo «bring»): el Anillo solo hay que tenerlo.
    stages: [{ dofusId: 1, objectives: [{ dofusId: 1, kind: 'bring', itemId: 932004 }] }],
  })
  const beta = await quest(931002, 'Beta', { levelMin: 120, prerequisites: [alfa.id] })
  const gama = await quest(931003, 'Gama cruda', {
    levelMin: 90,
    prerequisites: [delta.id],
    correction: { name: 'Gama de Torre' },
  })
  const epsilon = await quest(931006, 'Épsilon', {
    levelMin: 130,
    startPositions: [{ npcId: 931802, subAreaId: 931901, x: 1, y: 1 }],
  })

  const guide = (slug: string, title: string, questId: number, needs?: unknown, draft = false) =>
    payload.create({
      collection: 'quest-guides',
      data: {
        title,
        slug,
        quest: questId,
        ...(needs ? { summary: { needs } } : {}),
        _status: draft ? 'draft' : 'published',
      } as never,
      draft,
    })
  const alfaGuide = await guide('prueba-pl-alfa', 'Alfa', alfa.id, {
    items: [
      { item: itemIds['Madera Plprueba'], quantity: 4 },
      { item: itemIds['Carta Plprueba'], quantity: 1 },
      { item: itemIds['Anillo Plprueba'], quantity: 1 },
      { item: itemIds['Amuleto Plprueba'], quantity: 1 },
      { item: itemIds['Tela Plprueba'], quantity: 5 },
      { item: itemIds['Oculto Plprueba'], quantity: 2 },
    ],
    notes: notes(
      '1 x Mazmorra Antro Uno Plprueba.',
      '1 x Mazmorra Cripta Dos Plprueba.',
      '2 x Tela Plprueba.',
      '3 x Cuerda Plprueba (para el puente).',
      '1 x Carta Plprueba.',
    ),
  })
  await guide('prueba-pl-beta', 'Beta', beta.id, {
    notes: notes('1 x Mazmorra Antro Uno Plprueba.', '1 x Mazmorra del sueño.'),
    dungeons: [{ note: 'Mazmorra del sueño', dungeon: ids.d3 }],
  })
  await guide('prueba-pl-epsilon', 'Épsilon', epsilon.id, {
    notes: notes('1 x Mazmorra Cueva Oculta Plprueba.'),
  })
  // La guía sin publicar de Delta: la misión sale sin enlace.
  await guide('prueba-pl-delta', 'Delta', delta.id, undefined, true)

  const achievement = await payload.create({
    collection: 'achievements',
    data: { dofusId: 931101, name: 'Logro Plprueba' },
  })
  const page = (await payload.create({
    collection: 'achievement-pages',
    data: {
      achievement: achievement.id,
      name: 'Logro Plprueba',
      slug: 'prueba-pl-logro',
      state: 'published',
      _status: 'published',
      quests: [
        { name: 'Alternativas', quests: [beta.id, epsilon.id] },
        { name: 'Sola', quests: [gama.id] },
      ],
    },
  })) as { id: number }

  const base = { level: 180, _status: 'published' as const }
  await payload.create({
    collection: 'dofus-guides',
    data: {
      ...base,
      name: 'Dofus Uno Plprueba',
      slug: 'prueba-pl-uno',
      order: 1,
      state: 'published',
      egg: media.egg,
      // Lo que pide su Necesitarás: una mazmorra por nombre (la misma dos veces y la que ya pide
      // Alfa), una llave y una nota que no casan con ninguna, y dos opciones por nivel.
      needs: {
        groups: [
          {
            name: 'mazmorras',
            rows: [
              needNote('1 x Mazmorra Antro Uno Plprueba.'),
              needNote('Llave de la Mazmorra Anillo Escarlata Plprueba.'),
              needNote('Hacer mazmorras de nivel 200 para un drop del 0,7% xD.'),
              needNote('1 x Mazmorra Antro Uno Plprueba.'),
              needNote('Nivel 80 al 114: Fosa Cuatro Plprueba.'),
              needNote('Nivel 115 al 139: Torre Cinco Plprueba.'),
              needNote('Nivel 140 a 200: Nada Que Case Plprueba.'),
            ],
          },
        ],
      },
      parts: [
        { blockType: 'dofusQuests', title: 'Sueltas', quests: [{ guide: alfaGuide.id }] },
        { blockType: 'dofusAchievement', achievement: page.id },
      ],
    },
  })
  // El segundo comparte la página (Gama, Beta y Épsilon vuelven a salir) para probar que cada
  // misión sale una vez.
  await payload.create({
    collection: 'dofus-guides',
    data: {
      ...base,
      name: 'Dofus Dos Plprueba',
      slug: 'prueba-pl-dos',
      order: 2,
      state: 'published',
      parts: [{ blockType: 'dofusAchievement', achievement: page.id }],
    },
  })
  await payload.create({
    collection: 'dofus-guides',
    data: {
      ...base,
      name: 'Dofus En preparación Plprueba',
      slug: 'prueba-pl-preparando',
      order: 3,
      state: 'preparing',
      parts: [{ blockType: 'dofusAchievement', achievement: page.id }],
    },
  })
})

beforeEach(() => {
  process.env.MEMBERS_ENABLED = '1'
})

afterEach(() => {
  if (previousFlag === undefined) delete process.env.MEMBERS_ENABLED
  else process.env.MEMBERS_ENABLED = previousFlag
})

afterAll(async () => {
  await cleanUp()
  if (created.length > 0) {
    await payload.db.drizzle.delete(member).where(inArray(member.id, created))
  }
})

describe('buildPlannerData', () => {
  it('trae los Dofus publicados en el orden del índice, con su huevo y sus filas', async () => {
    const data = await buildPlannerData(payload)
    const ours = data.dofus.filter((dofus) => dofus.slug.startsWith('prueba-pl-'))
    // El que está En preparación no sale. Una fila con varias misiones son alternativas.
    expect(ours.map((dofus) => dofus.slug)).toEqual(['prueba-pl-uno', 'prueba-pl-dos'])
    const [uno, dos] = ours
    expect(uno!.name).toBe('Dofus Uno Plprueba')
    expect(uno!.egg).toEqual(small(await payload.findByID({ collection: 'media', id: media.egg })))
    expect(uno!.rows).toEqual([[931001], [931002, 931006], [931003]])
    expect(dos!.egg).toBeNull()
    expect(dos!.rows).toEqual([[931002, 931006], [931003]])
  })

  it('trae las misiones de las filas y sus prerrequisitos, aunque estén fuera de los Dofus', async () => {
    const { quests } = await buildPlannerData(payload)
    expect(
      Object.keys(quests)
        .filter((id) => id.startsWith('9310'))
        .sort(),
    ).toEqual(['931001', '931002', '931003', '931004', '931006'])
    // Delta no está en ninguna fila: entra por ser prerrequisito de Gama.
    expect(quests['931003']!.prereqs).toEqual([931004])
    expect(quests['931002']!.prereqs).toEqual([931001])
    expect(quests['931001']!.prereqs).toEqual([])
  })

  it('cada misión lleva su título corregido, su guía publicada, su nivel, su lugar y quien la da', async () => {
    const { quests } = await buildPlannerData(payload)
    const npc = await payload.find({
      collection: 'npcs',
      where: { dofusId: { equals: 931801 } },
      depth: 1,
    })
    expect(quests['931001']).toEqual({
      id: 931001,
      title: 'Alfa',
      slug: 'prueba-pl-alfa',
      level: 100,
      zone: 'Zona Alfa Plprueba',
      npc: 'Meriana Plprueba',
      x: 3,
      y: -4,
      giver: small(npc.docs[0]!.renderRight),
      prereqs: [],
      dungeons: [ids.d1, ids.d2],
      needs: expect.any(Array),
    })
    // El nombre que Torre corrigió gana; sin lugar fijo ni guía: nulos.
    expect(quests['931003']).toMatchObject({
      title: 'Gama de Torre',
      slug: null,
      level: 90,
      zone: null,
      npc: null,
      x: null,
      y: null,
      giver: null,
      dungeons: [],
    })
    // Con el PNJ oculto por Torre, la misión sale sin su nombre ni su cara, pero con su lugar.
    expect(quests['931006']).toMatchObject({
      slug: 'prueba-pl-epsilon',
      zone: 'Zona Alfa Plprueba',
      npc: null,
      x: 1,
      y: 1,
      giver: null,
    })
    // Una guía sin publicar no da slug; la zona sale de la subzona aunque no haya PNJ.
    expect(quests['931004']).toMatchObject({
      slug: null,
      zone: 'Zona Delta Plprueba',
      npc: null,
      x: 7,
      y: 8,
      giver: null,
    })
  })

  it('las mazmorras de una misión salen de su Necesitarás, por nombre y a mano, y se comparten', async () => {
    const { quests, dungeons } = await buildPlannerData(payload)
    // Beta: una por nombre (la misma que Alfa) y otra elegida a mano.
    expect(quests['931002']!.dungeons).toEqual([ids.d1, ids.d3])
    expect(quests['931001']!.dungeons).toContain(ids.d1)
    // La mazmorra que Torre ocultó no casa: Épsilon no pide ninguna.
    expect(quests['931006']!.dungeons).toEqual([])
    expect(Object.values(dungeons).map((dungeon) => dungeon.name)).not.toContain(
      'Cueva Oculta Plprueba',
    )
    // Las de los Dofus (d4 y d5) también están en el diccionario.
    const ours = Object.keys(dungeons).filter((id) =>
      [ids.d1, ids.d2, ids.d3, ids.d4, ids.d5].includes(Number(id)),
    )
    expect(ours.sort()).toEqual([ids.d1, ids.d2, ids.d3, ids.d4, ids.d5].map(String).sort())
  })

  it('cada Dofus lleva las mazmorras de su Necesitarás: las que casan, en orden y sin repetir', async () => {
    const { dofus } = await buildPlannerData(payload)
    const uno = dofus.find((entry) => entry.slug === 'prueba-pl-uno')!
    // La llave y «Hacer mazmorras de nivel 200…» no casan con ninguna y no salen; la misma
    // mazmorra dos veces es una entrada; la opción por nivel que no casa se cae sola.
    expect(uno.dungeons).toEqual([
      { options: [{ dungeon: ids.d1 }] },
      {
        options: [
          { dungeon: ids.d4, range: 'Nivel 80 al 114' },
          { dungeon: ids.d5, range: 'Nivel 115 al 139' },
        ],
      },
    ])
    // Sin Necesitarás, sin mazmorras.
    expect(dofus.find((entry) => entry.slug === 'prueba-pl-dos')!.dungeons).toEqual([])
  })

  it('las mazmorras de un Dofus entran en el diccionario con su nivel y la imagen de su jefe', async () => {
    const { dungeons } = await buildPlannerData(payload)
    const asset = async (id: number) => small(await payload.findByID({ collection: 'media', id }))
    // Casan por el nombre aunque la nota abra con la franja de nivel.
    expect(dungeons[ids.d4]).toEqual({
      id: ids.d4,
      name: 'Fosa Cuatro Plprueba',
      boss: await asset(media.boss),
      level: 100,
    })
    // Sin nivel guardado, null; sin imagen de jefe, tampoco hay imagen.
    expect(dungeons[ids.d5]).toEqual({
      id: ids.d5,
      name: 'Torre Cinco Plprueba',
      boss: null,
      level: null,
    })
    expect(dungeons[ids.d1]!.level).toBe(50)
    expect(dungeons[ids.d3]!.level).toBeNull()
  })

  it('cada mazmorra lleva su nombre y su imagen: la propia gana a la de su jefe', async () => {
    const { dungeons } = await buildPlannerData(payload)
    const asset = async (id: number) => small(await payload.findByID({ collection: 'media', id }))
    expect(dungeons[ids.d1]).toEqual({
      id: ids.d1,
      name: 'Antro Uno Plprueba',
      boss: await asset(media.boss),
      level: 50,
    })
    expect(dungeons[ids.d2]).toEqual({
      id: ids.d2,
      name: 'Cripta Dos Plprueba',
      boss: await asset(media.dungeon),
      level: null,
    })
    expect(dungeons[ids.d3]).toEqual({
      id: ids.d3,
      name: 'Sótano Tres Plprueba',
      boss: null,
      level: null,
    })
  })

  it('cabe de sobra en la caché de Next (2 MB)', async () => {
    const data = await buildPlannerData(payload)
    const size = JSON.stringify(data).length
    process.stderr.write(
      `planner data JSON: ${size} bytes, ${Object.keys(data.quests).length} quests\n`,
    )
    expect(size).toBeLessThan(1_000_000)
  })
})

describe('GET /api/planificador', () => {
  it('sin sesión, 401 y sin datos', async () => {
    const response = await get(undefined)
    expect(response.status).toBe(401)
    expect(await response.text()).toBe('')
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  it('un miembro sin Premium, 403 y sin datos', async () => {
    const who = await newMember('free')
    const response = await get(who.headers)
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'premium_required' })
  })

  it('un miembro Premium recibe los datos, sin caché', async () => {
    const who = await newMember('premium')
    const response = await get(who.headers)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    const data = await response.json()
    expect(data.quests['931001'].slug).toBe('prueba-pl-alfa')
    expect(data.dofus.map((dofus: { slug: string }) => dofus.slug)).toContain('prueba-pl-uno')
  })

  it('con las cuentas apagadas, 404', async () => {
    delete process.env.MEMBERS_ENABLED
    const who = await newMember('premium')
    expect((await get(who.headers)).status).toBe(404)
  })

  it('la ruta de Next exporta GET', () => {
    expect(typeof GET).toBe('function')
  })
})

describe('buildPlannerData: lo que pide cada misión (lista de compras)', () => {
  it('cuenta los objetos de la guía como «Necesitarás en total» de esa guía sola', async () => {
    const { quests } = await buildPlannerData(payload)
    const id = (name: string) => itemIds[`${name} Plprueba`]!
    // Enlazados con su cantidad; el objeto de misión enlazado y el que Torre ocultó, fuera;
    // la nota de Torre gana a la enlazada (Tela 5 → 2); una nota con paréntesis nombra el
    // objeto del catálogo y deja el paréntesis como detalle; una nota con un objeto de misión
    // lo trae aunque no se enlace.
    expect(quests['931001']!.needs).toEqual([
      { item: id('Madera'), quantity: 4 },
      // Un equipable que la misión no se queda: basta con tenerlo.
      { item: id('Anillo'), quantity: 1, held: true },
      // El que se queda (objetivo «bring») se gasta.
      { item: id('Amuleto'), quantity: 1 },
      { item: id('Tela'), quantity: 2 },
      { item: id('Cuerda'), quantity: 3, detail: 'para el puente' },
      { item: id('Carta'), quantity: 1 },
    ])
  })

  it('una misión sin guía publicada o sin objetos pide una lista vacía', async () => {
    const { quests } = await buildPlannerData(payload)
    // Gama no tiene guía, Delta solo un borrador, Beta y Épsilon solo mazmorras.
    for (const dofusId of ['931003', '931004', '931002', '931006']) {
      expect(quests[dofusId]!.needs).toEqual([])
    }
  })

  it('el diccionario de objetos lleva nombre e icono sin el original, por ID de Payload', async () => {
    const { quests, items } = await buildPlannerData(payload)
    const icon = small(await payload.findByID({ collection: 'media', id: media.item }))
    expect(icon).not.toBeNull()
    for (const need of quests['931001']!.needs) {
      expect(items[String(need.item)]).toBeDefined()
    }
    const madera = items[String(itemIds['Madera Plprueba'])]!
    expect(madera).toEqual({ id: itemIds['Madera Plprueba'], name: 'Madera Plprueba', icon })
    expect(madera.icon).not.toHaveProperty('original')
    // Solo el objeto de misión que nombra una nota lleva la marca.
    expect(items[String(itemIds['Carta Plprueba'])]).toMatchObject({ quest: true })
    expect(items[String(itemIds['Madera Plprueba'])]).not.toHaveProperty('quest')
    // Lo que Torre ocultó no entra.
    expect(items[String(itemIds['Oculto Plprueba'])]).toBeUndefined()
  })
})
