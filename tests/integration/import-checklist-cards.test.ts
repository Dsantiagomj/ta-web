import type { Payload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { checklistArt, checklistArtKey } from '../../scripts/import/checklists/art'
import {
  loadChecklistCards,
  type CardImportEntry,
  type LoadChecklistCardsOptions,
} from '../../scripts/import/checklists/cards'
import type { Checklist, ChecklistsIndex } from '@/payload-types'

import { startPayload, tinyPng } from './payload'

// La importación del arte de las tarjetas del índice /checklists, del hub de silvestre-checklist:
// sube cada imagen a Media una vez, rellena la tarjeta de cada checklist y la «???» del índice,
// en seco no escribe, una segunda pasada no cambia nada y lo que Torre cambia en el panel se
// queda (importSnapshot). Una checklist con un borrador a medias recibe la tarjeta en lo
// publicado y en su borrador, que sigue siendo el último y sin publicar.

let payload: Payload

const PREFIX = 'prueba-tarjeta-checklist'
const slugs = {
  plain: `${PREFIX}-nebuloso`,
  draft: `${PREFIX}-silvestre`,
  ocre: `${PREFIX}-ocre`,
}
const ART = {
  scene: 'prueba-tarjetas/zona.jpg',
  npc: 'prueba-tarjetas/pnj.png',
  otherScene: 'prueba-tarjetas/otra-zona.jpg',
  teaserScene: 'prueba-tarjetas/krosmoz.jpg',
  teaserEgg: 'prueba-tarjetas/huevo.png',
}

// La imagen que sube Torre en el panel; con clave, para borrarla al terminar.
const OWN_KEY = `${PREFIX}-propia`

const entries: CardImportEntry[] = [
  {
    slug: slugs.plain,
    card: {
      scene: { path: ART.scene, alt: 'Xelorium' },
      npc: { path: ART.npc, alt: 'Khelebragón' },
      npcFit: { height: 72, right: -30, top: 4 },
    },
  },
  // Sin guía de Dofus (el rush): su color viene del hub.
  {
    slug: slugs.draft,
    card: {
      scene: { path: ART.scene, alt: 'Xelorium' },
      color: '#e3c565',
      crown: [`${PREFIX}-vulbis`, `${PREFIX}-esmeralda`],
    },
  },
  // El nombre del hub: «Almas del Ocre» pasa a «Dofus Ocre» si Torre no lo cambió.
  { slug: slugs.ocre, name: 'Dofus Ocre', card: { scene: { path: ART.scene, alt: 'Xelorium' } } },
  // Una que todavía no está en la base: se avisa y no se crea.
  { slug: `${PREFIX}-sin-importar`, card: { scene: { path: ART.scene, alt: 'Xelorium' } } },
]

const teaser = {
  scene: { path: ART.teaserScene, alt: 'Krosmoz' },
  egg: { path: ART.teaserEgg, alt: 'Un Dofus por descubrir' },
}

const options = (apply = true, list = entries): LoadChecklistCardsOptions => ({
  entries: list,
  teaser,
  apply,
  art: checklistArt(payload, { readArt: async () => tinyPng().data, dryRun: !apply }),
})

/** Lo último guardado (el borrador si lo hay) o lo publicado. */
const read = async (slug: string, draft = true) =>
  (
    await payload.find({
      collection: 'checklists',
      where: { slug: { equals: slug } },
      draft,
      depth: 0,
      overrideAccess: true,
    })
  ).docs[0] as Checklist

const mediaId = async (path: string) =>
  (
    await payload.find({
      collection: 'media',
      where: { gameAsset: { equals: checklistArtKey(path) } },
      depth: 0,
      overrideAccess: true,
    })
  ).docs[0]?.id

/** Una imagen que sube Torre en el panel; con clave, para borrarla al terminar. */
const ownMedia = async () =>
  (
    await payload.create({
      collection: 'media',
      data: { alt: 'Su imagen', gameAsset: OWN_KEY },
      file: tinyPng(),
      overrideAccess: true,
    })
  ).id

const readIndex = async () =>
  (await payload.findGlobal({
    slug: 'checklists-index',
    depth: 0,
    overrideAccess: true,
  })) as ChecklistsIndex

const artCount = async () =>
  (
    await payload.count({
      collection: 'media',
      where: { gameAsset: { in: Object.values(ART).map(checklistArtKey) } },
      overrideAccess: true,
    })
  ).totalDocs

async function cleanUp() {
  await payload.delete({
    collection: 'checklists',
    where: { slug: { like: PREFIX } },
    overrideAccess: true,
  })
  await payload.updateGlobal({
    slug: 'checklists-index',
    data: { teaser: { scene: null, egg: null }, importSnapshot: null },
    overrideAccess: true,
  })
  await payload.delete({
    collection: 'media',
    where: { gameAsset: { in: [...Object.values(ART).map(checklistArtKey), OWN_KEY] } },
    overrideAccess: true,
  })
}

/** Las guías de Dofus de la corona, por su slug. */
const crownGuides: Record<string, number> = {}

beforeAll(async () => {
  payload = await startPayload()
  await payload.delete({
    collection: 'dofus-guides',
    where: { slug: { like: PREFIX } },
    overrideAccess: true,
  })
  for (const [order, name] of [
    [1, 'vulbis'],
    [2, 'esmeralda'],
  ] as const) {
    const guide = await payload.create({
      collection: 'dofus-guides',
      data: { name, slug: `${PREFIX}-${name}`, order: 900 + order, state: 'published' },
      overrideAccess: true,
    })
    crownGuides[name] = guide.id
  }
})

beforeEach(async () => {
  await cleanUp()
  await payload.create({
    collection: 'checklists',
    data: {
      name: 'Dofus de prueba',
      slug: slugs.plain,
      order: 901,
      state: 'published',
      _status: 'published',
    },
    overrideAccess: true,
  })
  // El Ocre como lo dejó la importación de las checklists: su nombre de entonces, en el snapshot.
  await payload.create({
    collection: 'checklists',
    data: {
      name: 'Almas del Ocre',
      slug: slugs.ocre,
      order: 903,
      state: 'published',
      importSnapshot: { name: 'Almas del Ocre', order: 903 },
      _status: 'published',
    },
    overrideAccess: true,
  })
  // La ficha publicada y, encima, un borrador a medias: lo que deja la importación al portar.
  const ficha = await payload.create({
    collection: 'checklists',
    data: {
      name: 'Silvestre de prueba',
      slug: slugs.draft,
      order: 902,
      state: 'preparing',
      description: 'La ficha publicada.',
      _status: 'published',
    },
    overrideAccess: true,
  })
  await payload.update({
    collection: 'checklists',
    id: ficha.id,
    data: { description: 'El borrador sin publicar.', steps: [{ zone: 'Amakna' }] },
    draft: true,
    overrideAccess: true,
  })
})

afterAll(async () => {
  await cleanUp()
  await payload.delete({
    collection: 'dofus-guides',
    where: { slug: { like: PREFIX } },
    overrideAccess: true,
  })
})

describe('loadChecklistCards', () => {
  it('en seco no sube ni escribe nada, y dice lo que haría', async () => {
    const report = await loadChecklistCards(payload, options(false))
    expect(await artCount()).toBe(0)
    expect((await read(slugs.plain)).card?.scene ?? null).toBeNull()
    expect(report.updated).toEqual([slugs.plain, slugs.draft, slugs.ocre])
    expect(report.missing).toEqual([`${PREFIX}-sin-importar`])
    expect(report.teaser).toBe('updated')
    expect(report.pendingArt).toBe(4)
  })

  it('sube cada imagen una vez y rellena la tarjeta con su encuadre', async () => {
    await loadChecklistCards(payload, options())
    // La escena la comparten dos checklists: un solo archivo.
    expect(await artCount()).toBe(4)
    const card = (await read(slugs.plain)).card!
    expect(card.scene).toBe(await mediaId(ART.scene))
    expect(card.npc).toBe(await mediaId(ART.npc))
    expect(card).toMatchObject({ npcHeight: 72, npcRight: -30, npcTop: 4 })
    // El color no lo trae: vacío, el de la guía de su Dofus.
    expect(card.color ?? null).toBeNull()
    // Va a lo publicado: el índice lo enseña ya.
    expect((await read(slugs.plain, false)).card?.scene).toBe(await mediaId(ART.scene))
  })

  it('con un borrador a medias, la tarjeta llega a lo publicado y al borrador, que no se publica', async () => {
    const stepIdBefore = (await read(slugs.draft)).steps?.[0]?.stepId
    expect(stepIdBefore).toBeTruthy()
    const report = await loadChecklistCards(payload, options())
    const scene = await mediaId(ART.scene)
    const published = await read(slugs.draft, false)
    expect(published.card?.scene).toBe(scene)
    expect(published.description).toBe('La ficha publicada.')
    expect(published.steps ?? []).toEqual([])
    const latest = await read(slugs.draft)
    expect(latest._status).toBe('draft')
    expect(latest.description).toBe('El borrador sin publicar.')
    // El paso del borrador sigue con su stepId: el progreso de cada persona va por él.
    expect(latest.steps?.map((step) => [step.zone, step.stepId])).toEqual([
      ['Amakna', stepIdBefore],
    ])
    expect(latest.card?.scene).toBe(scene)
    expect(published.card?.color).toBe('#e3c565')
    expect(latest.card?.color).toBe('#e3c565')
    // La corona, en el orden del catálogo: el primero va grande en el centro.
    const crown = [crownGuides.vulbis, crownGuides.esmeralda]
    expect(published.card?.crown).toEqual(crown)
    expect(latest.card?.crown).toEqual(crown)
    expect(report.withDraft).toEqual([slugs.draft])
  })

  describe('con un borrador a medias, si una escritura falla', () => {
    /** La base, salvo que `failWhen` decide qué update de checklists falla. */
    const failing = (failWhen: (data: Record<string, unknown>, draft: boolean) => boolean) =>
      new Proxy(payload, {
        get(target, key, receiver) {
          if (key !== 'update') return Reflect.get(target, key, receiver)
          return (args: Parameters<Payload['update']>[0]) => {
            const data = args.data as Record<string, unknown>
            if (args.collection === 'checklists' && failWhen(data, Boolean(args.draft))) {
              return Promise.reject(new Error('fallo inyectado'))
            }
            return target.update(args)
          }
        },
      })

    /** El ID de la última versión de la checklist: el borrador de Torre antes de importar. */
    const latestVersionId = async (slug: string) => {
      const { id } = await read(slug)
      const { docs } = await payload.findVersions({
        collection: 'checklists',
        where: { parent: { equals: id } },
        sort: '-updatedAt',
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      return docs[0]!.id
    }

    it('al publicar, el borrador de Torre vuelve a ser lo último y la importación falla', async () => {
      const broken = failing((data) => data._status === 'published')
      await expect(loadChecklistCards(broken, options(true, [entries[1]!]))).rejects.toThrow(
        /fallo inyectado/,
      )
      const latest = await read(slugs.draft)
      expect(latest._status).toBe('draft')
      expect(latest.description).toBe('El borrador sin publicar.')
      expect(latest.steps?.map((step) => step.zone)).toEqual(['Amakna'])
    })

    it('si tampoco se puede volver a guardar el borrador, falla nombrando la versión que restaurar', async () => {
      const draftVersion = await latestVersionId(slugs.draft)
      const broken = failing((data, draft) => data._status === 'published' || draft)
      await expect(loadChecklistCards(broken, options(true, [entries[1]!]))).rejects.toThrow(
        new RegExp(`versión ${draftVersion}\\b`),
      )
    })
  })

  it('la tarjeta «???» del índice recibe su escena y su huevo', async () => {
    await loadChecklistCards(payload, options())
    const index = await readIndex()
    expect(index.teaser?.scene).toBe(await mediaId(ART.teaserScene))
    expect(index.teaser?.egg).toBe(await mediaId(ART.teaserEgg))
    // Encendida, con su etiqueta y su texto de siempre.
    expect(index.teaser).toMatchObject({ enabled: true, label: 'En camino', text: '???' })
  })

  it('una segunda pasada no sube ni cambia nada', async () => {
    await loadChecklistCards(payload, options())
    const before = await read(slugs.draft)
    const report = await loadChecklistCards(payload, options())
    expect(await artCount()).toBe(4)
    expect(report.updated).toEqual([])
    expect(report.unchanged).toEqual([slugs.plain, slugs.draft, slugs.ocre])
    expect(report.teaser).toBe('unchanged')
    expect((await read(slugs.draft)).updatedAt).toBe(before.updatedAt)
  })

  it('lo que Torre cambia en el panel se queda; lo que no tocó sigue a la importación', async () => {
    await loadChecklistCards(payload, options())
    const plain = await read(slugs.plain)
    const own = (
      await payload.create({
        collection: 'media',
        data: { alt: 'Su escena', gameAsset: OWN_KEY },
        file: tinyPng(),
        overrideAccess: true,
      })
    ).id
    await payload.update({
      collection: 'checklists',
      id: plain.id,
      data: { card: { ...plain.card, scene: own, npcHeight: 60 }, _status: 'published' },
      overrideAccess: true,
    })
    await payload.updateGlobal({
      slug: 'checklists-index',
      data: { teaser: { egg: own } },
      overrideAccess: true,
    })

    // La importación cambia la escena y el encuadre del PNJ.
    const changed = entries.map((entry) =>
      entry.slug === slugs.plain
        ? {
            ...entry,
            card: {
              ...entry.card,
              scene: { path: ART.otherScene, alt: 'Otra zona' },
              npcFit: { height: 80, right: -20, top: 2 },
            },
          }
        : entry,
    )
    const report = await loadChecklistCards(payload, options(true, changed))
    const card = (await read(slugs.plain)).card!
    expect(card.scene).toBe(own)
    expect(card.npcHeight).toBe(60)
    // Lo que Torre no tocó llega.
    expect(card.npcRight).toBe(-20)
    expect(card.npcTop).toBe(2)
    expect(report.kept).toEqual(
      expect.arrayContaining([
        { slug: slugs.plain, field: 'scene' },
        { slug: slugs.plain, field: 'npcHeight' },
        { slug: 'checklists-index', field: 'egg' },
      ]),
    )
    expect((await readIndex()).teaser?.egg).toBe(own)
  })

  it('con un borrador a medias, lo publicado sale de lo publicado: lo que Torre cambió en el borrador no se publica', async () => {
    const own = await ownMedia()
    const silvestre = await read(slugs.draft)
    await payload.update({
      collection: 'checklists',
      id: silvestre.id,
      data: { card: { scene: own, npcHeight: 60 } },
      draft: true,
      overrideAccess: true,
    })
    const report = await loadChecklistCards(payload, options())
    const published = await read(slugs.draft, false)
    expect(published.card?.scene).toBe(await mediaId(ART.scene))
    expect(published.card?.npcHeight ?? null).toBeNull()
    const latest = await read(slugs.draft)
    expect(latest._status).toBe('draft')
    expect(latest.card).toMatchObject({ scene: own, npcHeight: 60 })
    expect(report.kept).toEqual(expect.arrayContaining([{ slug: slugs.draft, field: 'scene' }]))
  })

  it('la primera vez, sin nada importado antes, lo que Torre ya puso se queda y no sube su imagen', async () => {
    const own = await ownMedia()
    const plain = await read(slugs.plain)
    await payload.update({
      collection: 'checklists',
      id: plain.id,
      data: { card: { scene: own, npcHeight: 60 }, _status: 'published' },
      overrideAccess: true,
    })
    const dry = await loadChecklistCards(payload, options(false, [entries[0]!]))
    // Solo el PNJ: la escena de Torre se queda, así que no se sube la del hub.
    expect(dry.pendingArt).toBe(3)
    expect(dry.kept).toEqual(
      expect.arrayContaining([
        { slug: slugs.plain, field: 'scene' },
        { slug: slugs.plain, field: 'npcHeight' },
      ]),
    )
    await loadChecklistCards(payload, options(true, [entries[0]!]))
    const card = (await read(slugs.plain)).card!
    expect(card).toMatchObject({ scene: own, npcHeight: 60, npcRight: -30, npcTop: 4 })
    expect(card.npc).toBe(await mediaId(ART.npc))
    expect(await mediaId(ART.scene)).toBeUndefined()
  })

  it('«Almas del Ocre» pasa a «Dofus Ocre»; un nombre que Torre cambió se queda', async () => {
    const report = await loadChecklistCards(payload, options())
    const ocre = await read(slugs.ocre)
    expect(ocre.name).toBe('Dofus Ocre')
    expect((ocre.importSnapshot as { name?: string }).name).toBe('Dofus Ocre')
    expect(report.renamed).toEqual([slugs.ocre])

    await payload.update({
      collection: 'checklists',
      id: ocre.id,
      data: { name: 'Las almas', _status: 'published' },
      overrideAccess: true,
    })
    const again = await loadChecklistCards(payload, options())
    expect((await read(slugs.ocre)).name).toBe('Las almas')
    expect(again.kept).toEqual(expect.arrayContaining([{ slug: slugs.ocre, field: 'name' }]))
  })
})

describe('la corona de huevos', () => {
  it('con una guía de la corona que no está, lo dice y no escribe la corona', async () => {
    const list: CardImportEntry[] = [
      {
        slug: slugs.plain,
        card: {
          scene: { path: ART.scene, alt: 'Xelorium' },
          crown: [`${PREFIX}-vulbis`, `${PREFIX}-no-existe`],
        },
      },
    ]
    const report = await loadChecklistCards(payload, options(true, list))
    expect(report.missingGuides).toEqual([`${PREFIX}-no-existe`])
    expect((await read(slugs.plain)).card?.crown ?? []).toEqual([])
  })
})
