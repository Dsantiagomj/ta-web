import { readFileSync } from 'node:fs'
import path from 'node:path'
import { NotFound, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { Item, Media, Quest, QuestGuide } from '@/payload-types'

import { loadQuestGuides, type FetchImage } from '../../scripts/import/load-quest-guides'
import { parsePage } from '../../scripts/import/squarespace/parse-page'
import {
  GUIDE_SLUGS,
  stepTitleBlock,
  toQuestGuide,
  type ConvertedGuide,
} from '../../scripts/import/squarespace/to-quest-guide'
import { stepTitleContent } from '@/migrations/20261107_143215_remove_step_title'

import { startPayload, tinyPng } from './payload'

// IDs de DofusDB de quest_matches.csv. Solo existe en la base la de El cazador cazado;
// la de Intoxicación profunda falta y Operación «envenenamiento» no tiene cruce.
const QUEST_IDS: Record<string, number[]> = {
  'el-cazador-cazado': [1977],
  'intoxicacion-profunda': [1433],
  'operacion-envenenamiento': [],
  'entretanto-un-renacer': [2420],
  'seis-pies-bajo-tierra': [1976],
}
const EXISTING_QUEST = 1977
const TOFU_BEAK = 366
const MISSING_QUESTS = [1433, 2420, 1976]
// Los monstruos del combate de Seis pies bajo tierra, con sus IDs de DofusDB.
const FAMISHED = [
  { dofusId: 5281, name: 'Ramán famélico', iconId: 241 },
  { dofusId: 5282, name: 'Milirrata famélica', iconId: 239 },
  { dofusId: 5283, name: 'Miserata famélica', iconId: 254 },
]

function converted(): ConvertedGuide[] {
  return GUIDE_SLUGS.map((slug) => {
    const html = readFileSync(
      path.join(__dirname, '../fixtures/squarespace', `${slug}.html`),
      'utf8',
    )
    return toQuestGuide(parsePage(html), { slug, questDofusIds: QUEST_IDS[slug]! })
  })
}

/** El texto de un bloque de Lexical, sin los cortes entre nodos de distinto formato. */
function lexicalText(value: unknown): string {
  return [...JSON.stringify(value).matchAll(/"text":"((?:[^"\\]|\\.)*)"/g)]
    .map((match) => match[1])
    .join('')
}

/** Los bloques de un cuerpo en orden de lectura, con los de cada paso en su sitio. */
function flat<T extends { blockType: string }>(body: T[] | null | undefined): T[] {
  return (body ?? []).flatMap((block) =>
    block.blockType === 'step' ? ((block as unknown as { body?: T[] | null }).body ?? []) : [block],
  )
}

function imageUrls(guides: ConvertedGuide[]): Set<string> {
  return new Set(
    guides.flatMap(({ guide }) =>
      flat(guide.body).flatMap((block) => (block.blockType === 'image' ? [block.url] : [])),
    ),
  )
}

describe('carga de guías importadas de Squarespace', () => {
  let payload: Payload
  let quest: Quest
  let tofuBeak: Item
  const downloads: string[] = []
  // Sin red: cada imagen es un PNG de 1×1 px.
  const fetchImage: FetchImage = async (url) => {
    downloads.push(url)
    return tinyPng(decodeURIComponent(url.split('/').pop()!).replace(/\+/g, ' '))
  }

  async function guidesBySlug(): Promise<Map<string, QuestGuide>> {
    const found = await payload.find({
      collection: 'quest-guides',
      where: { slug: { in: [...GUIDE_SLUGS] } },
      pagination: false,
      depth: 0,
      draft: true,
    })
    return new Map(found.docs.map((doc) => [doc.slug, doc]))
  }

  async function versionCount(): Promise<number> {
    const ids = [...(await guidesBySlug()).values()].map((guide) => guide.id)
    const versions = await payload.findVersions({
      collection: 'quest-guides',
      where: { parent: { in: ids } },
      pagination: false,
      depth: 0,
    })
    return versions.docs.length
  }

  async function importedMedia(): Promise<Media[]> {
    const found = await payload.find({
      collection: 'media',
      where: { originalUrl: { contains: 'images.squarespace-cdn.com' } },
      pagination: false,
      depth: 0,
    })
    return found.docs
  }

  async function cleanUp() {
    // También por la URL original: una prueba le cambia la dirección a una guía.
    await payload.delete({
      collection: 'quest-guides',
      where: {
        or: [
          { slug: { in: [...GUIDE_SLUGS] } },
          {
            originalUrl: {
              in: GUIDE_SLUGS.map((slug) => `https://www.torrentearcano.com/${slug}`),
            },
          },
        ],
      },
    })
    await payload.delete({
      collection: 'media',
      where: { originalUrl: { contains: 'images.squarespace-cdn.com' } },
    })
    await payload.delete({
      collection: 'quests',
      where: { dofusId: { in: [EXISTING_QUEST, ...MISSING_QUESTS] } },
    })
    await payload.delete({ collection: 'items', where: { dofusId: { equals: TOFU_BEAK } } })
    await payload.delete({
      collection: 'monsters',
      where: { dofusId: { in: FAMISHED.map((monster) => monster.dofusId) } },
    })
    await payload.delete({ collection: 'dungeons', where: { dofusId: { equals: 990_555 } } })
  }

  beforeAll(async () => {
    payload = await startPayload()
    await cleanUp()
    for (const data of FAMISHED) await payload.create({ collection: 'monsters', data })
    tofuBeak = await payload.create({
      collection: 'items',
      data: { dofusId: TOFU_BEAK, name: 'Pico de tofu', typeId: 47, superTypeId: 9 },
    })
    quest = await payload.create({
      collection: 'quests',
      data: {
        dofusId: EXISTING_QUEST,
        name: 'El cazador cazado',
        // Distinta de la de la página de Torre, para ver de dónde sale cada dato
        startPositions: [{ npcName: 'Kerubim Crepin', x: 4, y: -18 }],
        needs: { items: [{ item: tofuBeak.id, quantity: 3 }] },
        // Distinta de la de su texto (24 316 XP): gana la de Torre
        rewards: { experience: 20_000, experienceMin: 14_062, kamas: 600 },
      },
    })
  })

  afterAll(async () => {
    await cleanUp()
    await payload.destroy()
  })

  it('en seco cuenta lo que haría y no escribe, no baja ni sube nada', async () => {
    const guides = converted()
    const result = await loadQuestGuides(payload, guides, { fetchImage, dryRun: true })

    expect(result.guides).toEqual({ created: 5, updated: 0, unchanged: 0, skipped: 0 })
    expect(result.media).toEqual({ created: imageUrls(guides).size, reused: 0 })
    expect(downloads).toEqual([])
    expect((await guidesBySlug()).size).toBe(0)
    expect(await importedMedia()).toEqual([])
  })

  it('crea las guías como borradores, con sus bloques, imágenes y misiones', async () => {
    const guides = converted()
    const urls = imageUrls(guides)

    const result = await loadQuestGuides(payload, guides, { fetchImage })

    expect(result.guides).toEqual({ created: 5, updated: 0, unchanged: 0, skipped: 0 })
    expect(result.media).toEqual({ created: urls.size, reused: 0 })
    expect(downloads.sort()).toEqual([...urls].sort())

    const saved = await guidesBySlug()
    expect([...saved.keys()].sort()).toEqual([...GUIDE_SLUGS].sort())
    for (const guide of saved.values()) expect(guide._status).toBe('draft')

    const hunter = saved.get('el-cazador-cazado')!
    expect(hunter).toMatchObject({
      title: 'El cazador cazado',
      originalUrl: 'https://www.torrentearcano.com/el-cazador-cazado',
      quest: quest.id,
      summary: { startNpc: 'Kerubim Crepin', startX: 3, startY: -17 },
    })
    // El texto de Squarespace va a las notas; la lista de objetos sale de DofusDB
    expect(hunter.summary?.needs).toMatchObject({
      notes: 'Literalmente nada xD.',
      items: [{ item: tofuBeak.id, quantity: 3 }],
    })

    // Las cinco se parten en pasos sin título; dentro van los bloques de contenido, y el
    // combate de Seis pies bajo tierra, cuyos monstruos están en la base.
    const topTypes = new Set(
      [...saved.values()].flatMap((guide) => guide.body?.map((block) => block.blockType) ?? []),
    )
    expect(topTypes).toContain('step')
    const blockTypes = new Set(
      [...saved.values()].flatMap((guide) => flat(guide.body).map((block) => block.blockType)),
    )
    expect([...blockTypes].sort()).toEqual(['callout', 'fight', 'image', 'richText', 'video'])

    const video = saved.get('intoxicacion-profunda')!.body?.at(-1)
    expect(video).toMatchObject({
      blockType: 'video',
      url: 'https://www.youtube.com/watch?v=VaY3tyYTq4A',
    })

    const callout = flat(saved.get('seis-pies-bajo-tierra')!.body).find(
      (block) => block.blockType === 'callout',
    )
    expect(callout).toMatchObject({ variant: 'warning' })
    expect(lexicalText(callout)).toMatch(/^Las anutrof NO deben morir/)

    const firstText = flat(hunter.body).find((block) => block.blockType === 'richText')
    expect(lexicalText(firstText)).toContain('Dirígete a la Biblioteca de Astrub')
  })

  it('las cifras de su texto van a los campos de recompensa y ganan a las de DofusDB', async () => {
    const hunter = (await guidesBySlug()).get('el-cazador-cazado')!
    expect(hunter.summary).toMatchObject({
      rewardExperience: 24_316,
      rewardKamas: 552,
      // Sin objetos de recompensa en DofusDB, sus líneas de objeto quedan como notas
      rewardNotes: '2 x Cuero de miserata strubiense.\n2 x Colmillos de ratas.',
      rewards: '24 316 XP.\n552 kamas.\n2 x Cuero de miserata strubiense.\n2 x Colmillos de ratas.',
    })
    // Su XP no es la de DofusDB: la mínima de DofusDB no va con ella
    expect(hunter.summary?.rewardExperienceMin ?? null).toBeNull()
  })

  it('guarda cada imagen en media con su URL original y su texto alternativo', async () => {
    const media = await importedMedia()
    expect(media).toHaveLength(imageUrls(converted()).size)

    const withAlt = media.find((doc) => doc.originalUrl?.endsWith('203347.png'))
    expect(withAlt?.alt).toMatch(/^Pantalla de diálogo/)
    const withoutAlt = media.find((doc) => doc.originalUrl?.endsWith('010216.png'))
    expect(withoutAlt?.alt).toBe('Operación «envenenamiento»')

    const hunter = (await guidesBySlug()).get('el-cazador-cazado')!
    const image = flat(hunter.body).find((block) => block.blockType === 'image')
    expect(media.map((doc) => doc.id)).toContain(image?.blockType === 'image' && image.image)
  })

  it('devuelve las rarezas de cada guía, también las misiones que faltan en la base', async () => {
    const result = await loadQuestGuides(payload, converted(), { fetchImage })

    expect(result.oddities['operacion-envenenamiento']).toContain('Sin misión de DofusDB enlazada')
    expect(result.oddities['intoxicacion-profunda']).toEqual([
      'Misión de DofusDB 1433 sin importar en quests',
    ])
    expect(result.oddities['el-cazador-cazado']).toEqual([])
  })

  it('una segunda pasada no duplica, no descarga ni guarda versiones de guías sin cambios', async () => {
    const before = downloads.length
    const mediaBefore = (await importedMedia()).length
    const versionsBefore = await versionCount()

    const result = await loadQuestGuides(payload, converted(), { fetchImage })

    expect(result.guides).toEqual({ created: 0, updated: 0, unchanged: 5, skipped: 0 })
    expect(await versionCount()).toBe(versionsBefore)
    expect(result.media).toEqual({ created: 0, reused: mediaBefore })
    expect(downloads).toHaveLength(before)
    expect(await importedMedia()).toHaveLength(mediaBefore)

    const saved = await guidesBySlug()
    expect(saved.size).toBe(5)
    for (const guide of saved.values()) expect(guide._status).toBe('draft')
  })

  it('la mazmorra que Torre eligió a mano para una nota se queda, y no cuenta como cambio', async () => {
    const dungeon = await payload.create({
      collection: 'dungeons',
      data: { dofusId: 990_555, name: 'Mazmorra de prueba' },
    })
    // Una guía importada con una nota de mazmorra en su Necesitarás.
    const withDungeon = [...(await guidesBySlug()).values()].find((guide) =>
      /mazmorra/i.test(guide.summary?.needs?.notes ?? ''),
    )!
    const note = withDungeon
      .summary!.needs!.notes!.split('\n')
      .find((line) => /mazmorra/i.test(line))!
    await payload.update({
      collection: 'quest-guides',
      id: withDungeon.id,
      data: { summary: { needs: { dungeons: [{ note, dungeon: dungeon.id }] } } },
      draft: true,
    })
    const versionsBefore = await versionCount()

    const result = await loadQuestGuides(payload, converted(), { fetchImage })

    expect(result.guides).toEqual({ created: 0, updated: 0, unchanged: 5, skipped: 0 })
    expect(await versionCount()).toBe(versionsBefore)
    const saved = (await guidesBySlug()).get(withDungeon.slug)!
    expect(saved.summary?.needs?.dungeons).toEqual([
      expect.objectContaining({ note, dungeon: dungeon.id }),
    ])
  })

  it('si la nota de una mazmorra elegida desaparece de Squarespace, la elección se quita y se avisa', async () => {
    const withPick = [...(await guidesBySlug()).values()].find(
      (guide) => (guide.summary?.needs?.dungeons ?? []).length > 0,
    )!
    const guides = converted()
    const changed = guides.find(({ guide }) => guide.slug === withPick.slug)!
    changed.guide.summary.needs = { notes: 'Solo hablar.' }

    const result = await loadQuestGuides(payload, guides, { fetchImage })

    expect(result.guides.updated).toBe(1)
    expect(result.oddities[withPick.slug]).toContainEqual(
      expect.stringMatching(/^Mazmorra elegida a mano quitada: «.+» ya no está en Notas$/),
    )
    const saved = (await guidesBySlug()).get(withPick.slug)!
    expect(saved.summary?.needs).toMatchObject({ notes: 'Solo hablar.', dungeons: [] })
    // Vuelve a la guía de siempre para las pruebas que siguen.
    await loadQuestGuides(payload, converted(), { fetchImage })
  })

  it('una guía que cambia guarda un borrador nuevo; las demás no se tocan', async () => {
    const versionsBefore = await versionCount()
    const guides = converted()
    guides[0]!.guide.summary.needs = { notes: 'Un objeto nuevo.' }

    // En seco la cuenta y no la guarda.
    const dry = await loadQuestGuides(payload, guides, { fetchImage, dryRun: true })
    expect(dry.guides).toEqual({ created: 0, updated: 1, unchanged: 4, skipped: 0 })
    expect(await versionCount()).toBe(versionsBefore)

    const result = await loadQuestGuides(payload, guides, { fetchImage })

    expect(result.guides).toEqual({ created: 0, updated: 1, unchanged: 4, skipped: 0 })
    expect(await versionCount()).toBe(versionsBefore + 1)
    const changed = (await guidesBySlug()).get(guides[0]!.guide.slug)!
    expect(changed).toMatchObject({
      _status: 'draft',
      summary: { needs: { notes: 'Un objeto nuevo.' } },
    })
  })

  it('un campo del resumen que desaparece se rellena con DofusDB, y repetir no guarda más versiones', async () => {
    const withoutFields = () => {
      const guides = converted()
      delete guides[0]!.guide.summary.needs
      delete guides[0]!.guide.summary.startX
      delete guides[0]!.guide.summary.startY
      return guides
    }

    const first = await loadQuestGuides(payload, withoutFields(), { fetchImage })
    expect(first.guides).toMatchObject({ updated: 1, unchanged: 4 })
    const cleared = (await guidesBySlug()).get(withoutFields()[0]!.guide.slug)!
    expect(cleared.summary).toMatchObject({
      needs: { notes: null, items: [{ item: tofuBeak.id, quantity: 3 }] },
      startX: 4,
      startY: -18,
    })

    const versionsBefore = await versionCount()
    const second = await loadQuestGuides(payload, withoutFields(), { fetchImage })
    expect(second.guides).toEqual({ created: 0, updated: 0, unchanged: 5, skipped: 0 })
    expect(await versionCount()).toBe(versionsBefore)
  })

  it('un visitante anónimo no ve los borradores importados', async () => {
    const found = await payload.find({
      collection: 'quest-guides',
      where: { slug: { in: [...GUIDE_SLUGS] } },
      overrideAccess: false,
    })
    expect(found.docs).toEqual([])

    const hunter = (await guidesBySlug()).get('el-cazador-cazado')!
    await expect(
      payload.findByID({ collection: 'quest-guides', id: hunter.id, overrideAccess: false }),
    ).rejects.toThrow(NotFound)
  })

  it('salta una guía con slug no válido y lo anota', async () => {
    const [first] = converted()
    const invalid: ConvertedGuide = {
      guide: { ...first!.guide, slug: 'Slug_Malo' },
      oddities: ['Slug no válido: Slug_Malo'],
    }

    const result = await loadQuestGuides(payload, [invalid], { fetchImage })

    expect(result.guides).toEqual({ created: 0, updated: 0, unchanged: 0, skipped: 1 })
    expect(result.oddities['Slug_Malo']).toEqual(['Slug no válido: Slug_Malo'])
  })

  // Una guía enlaza una sola misión: con varias, no se elige una al azar, lo decide Torre.
  it('con varias misiones de DofusDB no enlaza ninguna y lo anota', async () => {
    await payload.create({
      collection: 'quests',
      data: { dofusId: 1976, name: 'Seis pies bajo tierra' },
    })
    const hunter = converted().find(({ guide }) => guide.slug === 'el-cazador-cazado')!
    hunter.guide.questDofusIds = [EXISTING_QUEST, 1976]

    const result = await loadQuestGuides(payload, [hunter], { fetchImage })

    expect(result.guides).toMatchObject({ updated: 1 })
    expect(result.oddities['el-cazador-cazado']).toEqual([
      'Varias misiones de DofusDB (1977, 1976): sin enlazar, elige una en el panel',
    ])
    expect((await guidesBySlug()).get('el-cazador-cazado')!.quest ?? null).toBeNull()
  })

  it('guarda los pasos con sus coordenadas y sus capturas', async () => {
    const saved = (await guidesBySlug()).get('seis-pies-bajo-tierra')!
    const steps = (saved.body ?? []).filter((block) => block.blockType === 'step')
    expect(steps).toHaveLength(8)
    expect(steps[0]).toMatchObject({ x: 7, y: -19 })
    const image = flat(steps[0]!.body).find((block) => block.blockType === 'image')
    expect(image).toMatchObject({ image: expect.any(Number) })
    // Repetir la carga sin cambios no guarda versiones: lo prueba «una segunda pasada…».
  })

  it('el título de una marca «ETAPA n:» se guarda como el primer párrafo del paso, en negrita', async () => {
    const six = converted().find(({ guide }) => guide.slug === 'seis-pies-bajo-tierra')!
    const [first] = six.guide.body
    if (first?.blockType !== 'step') throw new Error('falta el paso')
    first.body.unshift(stepTitleBlock('Habla con Hupe Esse'))

    const result = await loadQuestGuides(payload, [six], { fetchImage })
    expect(result.guides).toMatchObject({ updated: 1 })
    const saved = (await guidesBySlug()).get('seis-pies-bajo-tierra')!
    const step = saved.body?.[0]
    if (step?.blockType !== 'step') throw new Error('falta el paso guardado')
    // El mismo Lexical que deja la migración que quitó el título del paso.
    expect(step.body?.[0]).toMatchObject({
      blockType: 'richText',
      content: stepTitleContent('Habla con Hupe Esse'),
    })

    const again = await loadQuestGuides(payload, [six], { fetchImage })
    expect(again.guides).toMatchObject({ unchanged: 1 })
  })

  it('la lista «N x Monstruo» después de «lucha contra» pasa a un bloque Combate', async () => {
    const saved = (await guidesBySlug()).get('seis-pies-bajo-tierra')!
    const fights = flat(saved.body).filter((block) => block.blockType === 'fight')
    expect(fights).toHaveLength(1)
    const monsters = await payload.find({
      collection: 'monsters',
      where: { dofusId: { in: FAMISHED.map((monster) => monster.dofusId) } },
      depth: 0,
      sort: 'dofusId',
    })
    expect(fights[0]).toMatchObject({
      monsters: monsters.docs.map((monster) => ({ monster: monster.id, quantity: 1 })),
    })
    // La frase que lo presenta se queda en el texto de antes; la lista ya no está.
    expect(lexicalText(saved.body)).toContain('Vas a empezar una lucha contra:')
    expect(lexicalText(saved.body)).not.toContain('1 x Ramán famélico')
  })

  it('un monstruo que no está en la base deja la lista en texto y lo anota', async () => {
    await payload.delete({ collection: 'monsters', where: { dofusId: { equals: 5283 } } })
    // La guía se importa de cero: guardada, su combate ya perdió el monstruo borrado y no
    // coincide con lo que escribió la importación, así que contaría como un cambio de Torre.
    await payload.delete({
      collection: 'quest-guides',
      where: { slug: { equals: 'seis-pies-bajo-tierra' } },
    })
    try {
      const six = converted().find(({ guide }) => guide.slug === 'seis-pies-bajo-tierra')!
      const result = await loadQuestGuides(payload, [six], { fetchImage })
      expect(result.oddities['seis-pies-bajo-tierra']).toContain(
        'Monstruo sin casar en un combate: Miserata famélica',
      )
      const saved = (await guidesBySlug()).get('seis-pies-bajo-tierra')!
      expect(flat(saved.body).some((block) => block.blockType === 'fight')).toBe(false)
      expect(lexicalText(saved.body)).toContain('1 x Ramán famélico')
    } finally {
      await payload.create({ collection: 'monsters', data: FAMISHED[2]! })
    }
  })
  // El snapshot (importSnapshot) guarda lo último que escribió la importación: un campo que
  // ya no coincide con él lo cambió Torre en el panel y no se toca (como en las guías de Dofus).
  describe('lo que Torre cambia en el panel', () => {
    const SLUG = 'intoxicacion-profunda'
    const guideFor = (guides: ConvertedGuide[]) => guides.find(({ guide }) => guide.slug === SLUG)!

    async function torreEdits(data: Record<string, unknown>) {
      const current = await saved()
      return payload.update({
        collection: 'quest-guides',
        id: current.id,
        data: { ...data, _status: 'published' } as never,
        depth: 0,
      })
    }

    async function saved(): Promise<QuestGuide> {
      const found = await payload.find({
        collection: 'quest-guides',
        where: { originalUrl: { equals: `https://www.torrentearcano.com/${SLUG}` } },
        depth: 0,
        draft: true,
      })
      expect(found.docs).toHaveLength(1)
      return found.docs[0]!
    }

    it('sobrevive a otra importación; lo que no tocó sigue a Squarespace', async () => {
      await loadQuestGuides(payload, converted(), { fetchImage })
      const before = await saved()
      const torreBody = (before.body ?? []).slice(0, -1)
      await torreEdits({
        title: 'Intoxicación profunda, por Torre',
        summary: { rewards: 'Su recompensa' },
        body: torreBody,
      })

      const guides = converted()
      const source = guideFor(guides).guide
      source.title = 'Intoxicación profunda (nuevo en Squarespace)'
      source.summary.rewards = 'Otra recompensa en Squarespace'
      source.summary.startNpc = 'Un PNJ nuevo'

      const result = await loadQuestGuides(payload, guides, { fetchImage })

      expect(result.guides).toMatchObject({ updated: 1 })
      expect(result.kept).toEqual(
        expect.arrayContaining([
          { slug: SLUG, field: 'title' },
          { slug: SLUG, field: 'summary.rewards' },
          { slug: SLUG, field: 'body' },
        ]),
      )
      const after = await saved()
      expect(after.title).toBe('Intoxicación profunda, por Torre')
      expect(after.summary?.rewards).toBe('Su recompensa')
      expect(after.summary?.startNpc).toBe('Un PNJ nuevo')
      expect(after.body).toHaveLength(torreBody.length)

      // Repetir con lo mismo no guarda nada más.
      const versionsBefore = await versionCount()
      const again = await loadQuestGuides(payload, guides, { fetchImage })
      expect(again.guides).toMatchObject({ updated: 0, unchanged: 5 })
      expect(await versionCount()).toBe(versionsBefore)
    })

    it('una recompensa que Torre cambia en el panel se queda al reimportar', async () => {
      const hunter = (await guidesBySlug()).get('el-cazador-cazado')!
      await payload.update({
        collection: 'quest-guides',
        id: hunter.id,
        data: { summary: { rewardExperience: 25_000 }, _status: 'published' },
        depth: 0,
      })

      const result = await loadQuestGuides(payload, converted(), { fetchImage })

      expect(result.kept).toContainEqual({
        slug: 'el-cazador-cazado',
        field: 'summary.rewardExperience',
      })
      const after = (await guidesBySlug()).get('el-cazador-cazado')!
      expect(after.summary).toMatchObject({ rewardExperience: 25_000, rewardKamas: 552 })
    })

    it('si Torre cambia la dirección, la guía se encuentra por su URL original y no se duplica', async () => {
      await torreEdits({ slug: 'intoxicacion-profunda-de-torre' })

      const result = await loadQuestGuides(payload, converted(), { fetchImage })

      expect(result.guides.created).toBe(0)
      expect(result.kept).toContainEqual({ slug: SLUG, field: 'slug' })
      expect((await saved()).slug).toBe('intoxicacion-profunda-de-torre')
      await torreEdits({ slug: SLUG })
    })

    it('en una guía importada antes del snapshot, un campo distinto de Squarespace se queda', async () => {
      await torreEdits({ title: 'Título que Torre puso antes', importSnapshot: null })

      const result = await loadQuestGuides(payload, converted(), { fetchImage })

      expect(result.kept).toContainEqual({ slug: SLUG, field: 'title' })
      expect((await saved()).title).toBe('Título que Torre puso antes')
      // Lo que ya coincidía queda anotado una vez, sin cambiar el contenido.
      const versionsBefore = await versionCount()
      const again = await loadQuestGuides(payload, converted(), { fetchImage })
      expect(again.guides).toMatchObject({ updated: 0, unchanged: 5 })
      expect(await versionCount()).toBe(versionsBefore)
      expect((await saved()).title).toBe('Título que Torre puso antes')
    })
  })
})
