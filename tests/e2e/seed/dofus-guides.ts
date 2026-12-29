// Las guías de Dofus de prueba de las E2E y Lighthouse CI: el «Dofus Ocre» completo (su huevo,
// Prerrequisitos, Necesitarás, el logro sembrado «La ocasión hace al ladrón» con las misiones
// que escribe Torre, una misión suelta con la nota de Torre y un enlace que no es una misión,
// la checklist y el vídeo), el «Dofawa» publicado sin
// logros y el «Jyfus» En preparación; y la entradilla del índice. Se siembra después de las
// guías y del logro; repetirlo no duplica nada.
import path from 'node:path'
import type { Payload } from 'payload'

import { seedAchievement } from './achievements'
import { seedGuide, sharedDungeonGuide } from './guides'

/** Un texto enriquecido de uno o más párrafos, como lo guarda el editor del panel. */
const paragraph = (...texts: string[]) => ({
  root: {
    type: 'root',
    direction: null,
    format: '' as const,
    indent: 0,
    version: 1,
    children: texts.map((text) => ({
      type: 'paragraph',
      direction: null,
      format: '',
      indent: 0,
      version: 1,
      textFormat: 0,
      textStyle: '',
      children: [
        { type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 },
      ],
    })),
  },
})

/** Una nota de Necesitarás, como la guarda el panel. */
const needNote = (text: string) => ({ blockType: 'needNote' as const, text: paragraph(text) })

export const seedDofus = {
  index: { intro: 'Descubre aquí todas las diferentes guías de los Dofus.' },
  ocre: {
    slug: 'dofus-ocre',
    name: 'Dofus Ocre',
    egg: 'public/img/game/dofus/dofus-ocre.webp',
    color: '#d18b23',
    work: '5 misiones en 1 logro',
    level: 'Nivel 160, primordial',
    tag: 'Primordial',
    prerequisite: 'Nivel mínimo 40.',
    intro: 'Para obtener tu Dofus Ocre, necesitarás cumplir con el logro El fin de la eternidad.',
    // Dos objetos con la nota en medio, como los escribe Torre: la página pone las notas detrás.
    needsItems: [
      { name: 'Pico de tofu', quantity: 3 },
      { name: 'Ojo de arakmutada', quantity: 1 },
    ],
    needsDungeon: '1 x Casa de los Espíritus.',
    needsNote: 'Piedras de alma de jefes de mazmorra y archimonstruos.',
    // La misma nota sigue en un segundo párrafo: los dos van uno debajo del otro.
    needsNoteMore: 'También sirven las del mercadillo.',
    // Las misiones del logro como las escribe Torre, no las de su página: su texto, una fila
    // que enlaza dos guías (como «La fatalidad - El destino - La rivalidad» del Hielos) y una
    // misión sin guía. Son tres, como las de la página: las cifras no cambian.
    torreQuests: {
      own: '¡Esto hace aguas!',
      pair: ['Seis pies bajo tierra', 'Esto hace aguas'],
      noGuide: 'El cazador cazado (en la web de siempre)',
    },
    looseTitle: 'También algunas misiones random',
    looseNote: '(solo empezarla)',
    // Lo que Torre enlaza en una lista que no es una misión (el Marfil): sin número.
    looseLink: {
      title: 'Logro: La ocasión hace al ladrón',
      link: '/la-ocasion-hace-al-ladron',
      note: 'completo',
    },
    checklist: { name: 'Almas del Ocre', url: 'https://www.torrentearcano.com/lista-ocre' },
    video: 'https://www.youtube.com/watch?v=ovPAxnBdKYQ',
  },
  // Un paso a paso como el de la Piñata de pino: prosa, una captura, un paso y el cierre.
  dofawa: {
    slug: 'dofawa',
    name: 'Dofawa',
    bodyIntro: 'Allí encontrarás a Gobalden con el que tienes que hablar.',
    bodyImageAlt: 'Las respuestas correctas para Gobalden',
    bodyStep: 'Después, dirígete a Valonia [38,-80] y habla con Goblepino.',
    bodyOutro: 'Por fin obtendrás tu Dofawa xD Así de simple.',
    // Necesitarás con sus mazmorras: la que nombra la mazmorra sembrada (la Casa de los
    // Espíritus, por su jefe Kumijo) lleva su jefe; la que no nombra ninguna, el icono de
    // mazmorra; el combate, nada. El Ocre pide la misma: sale en «¿Vas por varios a la vez?».
    needsDungeons: ['1 x Mazmorra Kumijo.', 'Mazmorras nivel 200'],
    needsCombat: 'Un par de combates por allí y por allá.',
  },
  jyfus: { slug: 'jyfus', name: 'Jyfus' },
}

async function findOne<T extends { id: number }>(
  payload: Payload,
  collection: 'items' | 'achievement-pages' | 'quest-guides' | 'dofus-guides' | 'media',
  field: string,
  value: string | number,
): Promise<T | undefined> {
  const { docs } = await payload.find({
    collection,
    where: { [field]: { equals: value } },
    limit: 1,
    depth: 0,
    draft: true,
  })
  return docs[0] as unknown as T | undefined
}

/** Siembra las tres guías de Dofus y la entradilla del índice; repetirla no duplica nada. */
export async function seedDofusGuides(payload: Payload): Promise<void> {
  const achievement = await findOne(payload, 'achievement-pages', 'slug', seedAchievement.slug)
  const loose = await findOne(payload, 'quest-guides', 'slug', seedGuide.slug)
  const previous = await findOne(payload, 'quest-guides', 'slug', seedGuide.prerequisite.slug)
  const echoes = await findOne(payload, 'quest-guides', 'slug', sharedDungeonGuide.slug)
  const needItems = await Promise.all(
    seedDofus.ocre.needsItems.map(({ name }) => findOne(payload, 'items', 'name', name)),
  )
  if (!achievement || !loose || !previous || !echoes || needItems.some((item) => !item)) {
    throw new Error('Faltan el logro, la guía o el objeto de prueba: siembra antes las guías')
  }

  const eggKey = 'dofusdb-item-image:23012:e2e'
  const egg =
    (await findOne(payload, 'media', 'gameAsset', eggKey)) ??
    (await payload.create({
      collection: 'media',
      data: { alt: seedDofus.ocre.name, gameAsset: eggKey },
      filePath: path.resolve(seedDofus.ocre.egg),
    }))
  const dofusItem =
    (await findOne(payload, 'items', 'dofusId', 7754)) ??
    (await payload.create({
      collection: 'items',
      data: { dofusId: 7754, name: 'Dofus Ocre', level: 160, image: egg.id },
    }))

  const dofawaItem =
    (await findOne(payload, 'items', 'dofusId', 991_811)) ??
    (await payload.create({
      collection: 'items',
      data: { dofusId: 991_811, name: seedDofus.dofawa.name, level: 6, image: egg.id },
    }))

  const bodyImage =
    (await findOne(payload, 'media', 'alt', seedDofus.dofawa.bodyImageAlt)) ??
    (await payload.create({
      collection: 'media',
      data: { alt: seedDofus.dofawa.bodyImageAlt },
      filePath: path.resolve(seedDofus.ocre.egg),
    }))

  const { ocre } = seedDofus
  const guides = [
    {
      slug: seedDofus.dofawa.slug,
      name: seedDofus.dofawa.name,
      dofus: dofawaItem.id,
      order: 1,
      state: 'published' as const,
      level: 6,
      color: '#ff9118',
      needs: {
        groups: [
          { name: 'combates' as const, rows: [needNote(seedDofus.dofawa.needsCombat)] },
          { name: 'mazmorras' as const, rows: seedDofus.dofawa.needsDungeons.map(needNote) },
        ],
      },
      body: [
        { blockType: 'richText' as const, content: paragraph(seedDofus.dofawa.bodyIntro) },
        {
          blockType: 'image' as const,
          image: bodyImage.id,
        },
        {
          blockType: 'step' as const,
          x: 38,
          y: -80,
          body: [{ blockType: 'richText' as const, content: paragraph(seedDofus.dofawa.bodyStep) }],
        },
        { blockType: 'richText' as const, content: paragraph(seedDofus.dofawa.bodyOutro) },
      ],
    },
    {
      slug: seedDofus.jyfus.slug,
      name: seedDofus.jyfus.name,
      order: 2,
      state: 'preparing' as const,
      level: 20,
      tag: 'event' as const,
    },
    {
      slug: ocre.slug,
      name: ocre.name,
      order: 3,
      state: 'published' as const,
      level: 160,
      tag: 'primordial' as const,
      color: ocre.color,
      dofus: dofusItem.id,
      prerequisites: paragraph(ocre.prerequisite),
      intro: paragraph(ocre.intro),
      needs: {
        groups: [
          { name: 'mazmorras' as const, rows: [needNote(ocre.needsDungeon)] },
          {
            name: 'recursos' as const,
            rows: [
              {
                blockType: 'needItem' as const,
                item: needItems[0]!.id,
                quantity: ocre.needsItems[0]!.quantity,
              },
              {
                blockType: 'needNote' as const,
                text: paragraph(ocre.needsNote, ocre.needsNoteMore),
              },
              {
                blockType: 'needItem' as const,
                item: needItems[1]!.id,
                quantity: ocre.needsItems[1]!.quantity,
              },
            ],
          },
        ],
      },
      parts: [
        {
          blockType: 'dofusAchievement' as const,
          achievement: achievement.id,
          pageQuests: false,
          ownQuests: [
            { title: ocre.torreQuests.own, guides: [previous.id] },
            { title: ocre.torreQuests.pair.join(' - '), guides: [loose.id, previous.id] },
            { title: ocre.torreQuests.noGuide, guides: [] },
          ],
        },
        {
          blockType: 'dofusQuests' as const,
          title: ocre.looseTitle,
          quests: [{ guide: loose.id, note: ocre.looseNote }, { guide: echoes.id }, ocre.looseLink],
        },
      ],
      checklist: ocre.checklist,
      video: ocre.video,
    },
  ]
  for (const guide of guides) {
    const existing = await findOne(payload, 'dofus-guides', 'slug', guide.slug)
    // En una base reutilizada, el paso a paso y el Dofus de la Dofawa y las mazmorras de las dos
    // que se sembraron antes llegan ahora.
    if (existing && 'needs' in guide) {
      await payload.update({
        collection: 'dofus-guides',
        id: existing.id,
        data: {
          ...('body' in guide && { body: guide.body }),
          ...('dofus' in guide && { dofus: guide.dofus }),
          needs: guide.needs,
        } as never,
      })
    }
    if (existing) continue
    await payload.create({
      collection: 'dofus-guides',
      data: { ...guide, _status: 'published' } as never,
    })
  }

  const index = await payload.findGlobal({ slug: 'dofus-guides-index', depth: 0 })
  if (!index.intro) {
    await payload.updateGlobal({
      slug: 'dofus-guides-index',
      data: { intro: paragraph(seedDofus.index.intro) as never },
    })
  }
}
