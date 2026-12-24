// Las checklists de prueba del índice /checklists y del menú, además de las de la página
// (tests/e2e/seed/checklists.ts): el «Dofus Nebuloso» Publicado (su página existe) y el
// «Silvestre» En preparación vienen de allí. Aquí se añaden una En preparación con
// legacyHref y el huevo de su Dofus, una En preparación sin él (apagada) y un borrador que no
// sale. Se siembra después de las checklists de la página; repetirlo no duplica nada.
import type { Payload } from 'payload'

import { seedChecklists } from './checklists'
import { seedDofus } from './dofus-guides'

export const indexChecklists = {
  /** Publicada, con su página: la siembra tests/e2e/seed/checklists.ts. */
  published: {
    slug: seedChecklists.nebuloso.slug,
    name: seedChecklists.nebuloso.name,
    description: seedChecklists.nebuloso.description,
    /** El h1 de su página. */
    title: seedChecklists.nebuloso.title,
  },
  legacy: {
    slug: 'lista-ocre',
    name: 'Almas del Ocre',
    description: 'Las almas de la eterna cosecha, una a una.',
    legacyHref: 'https://www.torrentearcano.com/lista-ocre',
  },
  /**
   * Otra de las mismas almas, Publicada como la del Ocre en producción: los intercambios
   * (cuentas-intercambios.spec.ts) solo son de una lista que se ve. Al final del índice.
   */
  soulsPublished: {
    slug: 'almas-para-cambiar',
    name: 'Almas para cambiar',
    description: 'Las mismas almas, en una lista publicada.',
  },
  preparing: { slug: 'checklist-jyfus', name: 'Checklist del Jyfus' },
  /**
   * El borrador de almas sobre la ficha del Ocre, como lo deja la importación: la vista previa
   * del panel lo enseña; un visitante sigue yendo a Squarespace. Tres almas en dos etapas: un
   * jefe en su mazmorra y dos archimonstruos, en dos regiones.
   */
  souls: {
    intro: 'Empieza por los jefes: sus mazmorras dan también archimonstruos.',
    quest: { dofusId: 991_439, name: 'La eterna cosecha de prueba' },
    subareas: [
      { dofusId: 991_401, name: 'Playa de Arena', areaName: 'Astrub' },
      { dofusId: 991_402, name: 'Bosque de Amakna', areaName: 'Amakna' },
    ],
    monsters: [
      { dofusId: 991_601, name: 'Mob Lasponja', levels: [20, 30], boss: true, subAreaId: 991_401 },
      { dofusId: 991_602, name: 'Pikopi', levels: [55], archmonster: true, subAreaId: 991_402 },
      {
        dofusId: 991_603,
        // Largo a propósito: la tarjeta lo corta en dos líneas y mide lo mismo que las demás.
        name: 'Arakna Maja, la Tejedora Incansable de las Telarañas del Bosque Sombrío',
        levels: [12, 13],
        archmonster: true,
        subAreaId: 991_401,
      },
    ],
    dungeon: { dofusId: 991_701, name: 'Castillo de Arena', level: 25 },
  },
  draft: { slug: 'checklist-borrador', name: 'Checklist en borrador' },
}

const findId = async (payload: Payload, collection: 'checklists' | 'dofus-guides', slug: string) =>
  (await payload.find({ collection, where: { slug: { equals: slug } }, limit: 1, depth: 0 }))
    .docs[0]?.id

export async function seedChecklistIndex(payload: Payload) {
  const { legacy, preparing, draft } = indexChecklists
  const checklists = [
    {
      ...legacy,
      order: 2,
      state: 'preparing',
      dofusGuide: await findId(payload, 'dofus-guides', seedDofus.ocre.slug),
      _status: 'published',
    },
    { ...preparing, order: 4, state: 'preparing', _status: 'published' },
    { ...draft, order: 0, state: 'preparing', _status: 'draft' },
  ]
  for (const data of checklists) {
    if (await findId(payload, 'checklists', data.slug)) continue
    const created = await payload.create({
      collection: 'checklists',
      data: data as never,
      draft: data._status === 'draft',
    })
    if (data.slug === legacy.slug) await seedOcreSouls(payload, created.id)
  }
  await seedPublishedSouls(payload)
}

/** La lista de los intercambios, con la misión de almas del Ocre: también si esa ya estaba. */
async function seedPublishedSouls(payload: Payload) {
  const { soulsPublished, souls } = indexChecklists
  if (await findId(payload, 'checklists', soulsPublished.slug)) return
  const { docs } = await payload.find({
    collection: 'quests',
    where: { dofusId: { equals: souls.quest.dofusId } },
    limit: 1,
    depth: 0,
  })
  await payload.create({
    collection: 'checklists',
    data: {
      ...soulsPublished,
      order: 90,
      state: 'published',
      kind: 'souls',
      soulsQuest: docs[0].id,
      _status: 'published',
    },
  })
}

/** Las almas del Ocre de prueba y su borrador de almas sobre la ficha publicada. */
async function seedOcreSouls(payload: Payload, checklistId: number) {
  const { souls } = indexChecklists
  for (const subarea of souls.subareas) {
    await payload.create({ collection: 'subareas', data: subarea })
  }
  const monsters = []
  for (const monster of souls.monsters) {
    monsters.push(await payload.create({ collection: 'monsters', data: monster }))
  }
  await payload.create({
    collection: 'dungeons',
    data: { ...souls.dungeon, bosses: [monsters[0].id] },
  })
  const bring = (monster: (typeof souls.monsters)[number], index: number) => ({
    dofusId: index + 1,
    kind: 'bring' as const,
    monsterId: monster.dofusId,
    text: `Lleva 1 alma(s) de {monster,${monster.dofusId}} a {npc,1}`,
  })
  const [boss, ...archis] = souls.monsters
  const quest = await payload.create({
    collection: 'quests',
    data: {
      ...souls.quest,
      stages: [
        { dofusId: 1, objectives: [bring(boss, 0)] },
        { dofusId: 2, objectives: archis.map((monster, index) => bring(monster, index + 1)) },
      ],
    },
  })
  // La ficha publicada ya es de almas, como en producción: los pasos de otra checklist leen de
  // ella las que se capturan. Su intro va solo en el borrador.
  await payload.update({
    collection: 'checklists',
    id: checklistId,
    data: { kind: 'souls', soulsQuest: quest.id, _status: 'published' },
  })
  await payload.update({
    collection: 'checklists',
    id: checklistId,
    draft: true,
    data: {
      kind: 'souls',
      soulsQuest: quest.id,
      prerequisites: { intro: souls.intro },
      legacy: { prefix: 'cosecha:' },
    },
  })
  await seedCaptures(payload, monsters[0].id)
}

/** El alma del jefe, en dos pasos del rush: su mazmorra se pasa dos veces. */
async function seedCaptures(payload: Payload, boss: number) {
  const { docs } = await payload.find({
    collection: 'checklists',
    where: { slug: { equals: seedChecklists.rush.slug } },
    limit: 1,
    depth: 0,
  })
  const rush = docs[0]
  await payload.update({
    collection: 'checklists',
    id: rush.id,
    data: {
      steps: rush.steps?.map((step, index) => (index === 1 ? step : { ...step, captures: [boss] })),
      _status: 'published',
    },
  })
}
