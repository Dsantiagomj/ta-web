import { describe, expect, it } from 'vitest'

import type { NoteItemDoc } from '@/lib/achievements/page'
import type { Media } from '@/payload-types'
import {
  guideStart,
  nextQuestCard,
  guideContent,
  guideDungeonNotes,
  guideLevel,
  guideNoteNames,
  guideSeo,
  prerequisiteQuestIds,
  questGiverId,
  questDofusId,
  questHeaderProps,
  type GuideDoc,
  type NextGuideDoc,
} from '@/lib/guides/page'
import { titleLinks } from '@/lib/site/title-links'

const richText = (text: string) => ({
  root: {
    type: 'root',
    format: '' as const,
    indent: 0,
    version: 1,
    direction: 'ltr' as const,
    children: [{ type: 'paragraph', version: 1, children: [{ type: 'text', text, version: 1 }] }],
  },
})

const item = (id: number, name: string, superTypeId = 9) => ({ id, name, superTypeId })

/** Un render de PNJ subido a Media, sin variantes: solo el original. */
const render = (id: number, name: string): Media => ({
  id,
  alt: 'Hupe Esse',
  url: `/api/media/file/${name}.png`,
  filename: `${name}.png`,
  mimeType: 'image/png',
  width: 334,
  height: 720,
  sizes: {
    'webp-480': {
      url: `/api/media/file/${name}.webp`,
      width: 334,
      height: 720,
      filename: `${name}.webp`,
    },
  },
  updatedAt: '',
  createdAt: '',
})

// «Seis pies bajo tierra» (DofusDB 1976), leída con depth 2 como la carga la página.
const guide: GuideDoc = {
  title: 'Seis pies bajo tierra',
  slug: 'seis-pies-bajo-tierra',
  quest: {
    id: 1976,
    name: 'Seis pies bajo tierra',
    levelMin: 20,
    prerequisites: [{ id: 1975, name: 'Esto hace aguas' }],
    rewards: {
      experience: 16380,
      kamas: 390,
      items: [
        { item: item(373, 'Intestino de araknáusea'), quantity: 1 },
        { item: item(366, 'Pico de tofu'), quantity: 2 },
        // Sin poblar: no hay nombre que enseñar.
        { item: 999, quantity: 1 },
      ],
    },
  },
  summary: {
    prerequisites: 'Nivel mínimo 20.\nEsto hace aguas.\n\n',
    needs: {
      items: [
        { item: item(737, 'Dofus Esmeralda'), quantity: 1 },
        // Objeto de misión: lo da el juego.
        { item: item(8000, 'Carta de Hupe', 14), quantity: 1 },
      ],
      notes: '1 x Combate (solo).\n',
    },
    startNpc: 'Hupe Esse',
    startX: 7,
    startY: -19,
  },
  body: [],
  seo: { metaTitle: null, metaDescription: null },
}

describe('guideLevel', () => {
  it('es el nivel mínimo de la misión enlazada', () => {
    expect(guideLevel(guide)).toBe(20)
  })

  it('sin misión, o sin nivel, no hay medallón', () => {
    expect(guideLevel({ ...guide, quest: null })).toBeUndefined()
    expect(guideLevel({ ...guide, quest: 1976 })).toBeUndefined()
    expect(guideLevel({ ...guide, quest: { id: 1, name: 'x', levelMin: 0 } })).toBeUndefined()
  })
})

describe('questHeaderProps', () => {
  const withData: GuideDoc = {
    ...guide,
    quest: {
      ...(guide.quest as object as Exclude<GuideDoc['quest'], number | null | undefined>),
      zone: 'Astrub',
      achievement: {
        dofusId: 1671,
        name: 'La ocasión hace al ladrón',
        slug: 'la-ocasion-hace-al-ladron',
        position: 2,
        total: 3,
      },
      rewards: {
        ...(guide.quest as { rewards: object }).rewards,
        experience: 16380,
        experienceMin: 9800,
      },
    },
  }

  it('el subtítulo: zona, nivel y «Misión 2 de 3», sin el nombre del logro', () => {
    expect(questHeaderProps(withData, []).meta).toEqual({
      zone: 'Astrub',
      level: 20,
      achievement: { position: 2, total: 3 },
    })
  })

  it('la zona y el nivel que escribió Torre ganan a los de DofusDB', () => {
    const own = { ...withData, summary: { ...withData.summary, zone: ' Cementerio ', level: 22 } }
    expect(questHeaderProps(own, []).meta).toMatchObject({ zone: 'Cementerio', level: 22 })
    expect(guideLevel(own)).toBe(22)
    // Sin zona de DofusDB, la de Torre.
    expect(
      questHeaderProps({ ...guide, summary: { ...guide.summary, zone: 'Astrub' } }, []).meta,
    ).toMatchObject({ zone: 'Astrub' })
    // Vacío o en blanco, la de DofusDB.
    const blank = { ...withData, summary: { ...withData.summary, zone: '  ', level: null } }
    expect(questHeaderProps(blank, []).meta).toMatchObject({ zone: 'Astrub', level: 20 })
  })

  it('con página de logro, la posición y el total salen de sus misiones', () => {
    // Un ciudadano modelo: DofusDB cuenta 24 misiones; la página, 6 (la de clase es una).
    expect(questHeaderProps(withData, [], null, { position: 4, total: 6 }).meta).toMatchObject({
      achievement: { position: 4, total: 6 },
    })
  })

  it('la misión diaria o semanal lo dice con el dato del juego', () => {
    const daily = {
      ...withData,
      quest: { ...(withData.quest as object), repeats: 'daily' },
    } as typeof withData
    expect(questHeaderProps(daily, []).meta.repeats).toBe('daily')
    expect(questHeaderProps(withData, []).meta).not.toHaveProperty('repeats')
  })

  it('sin zona ni logro, solo el nivel; sin misión, nada', () => {
    expect(questHeaderProps(guide, []).meta).toEqual({ level: 20 })
    expect(questHeaderProps({ ...guide, quest: null }, []).meta).toEqual({})
  })

  it('el PNJ con sus dos renders, su nombre del resumen y la posición de inicio', () => {
    const giver = {
      name: 'Hupe Esse (DofusDB)',
      renderRight: render(10, 'derecha'),
      renderLeft: render(11, 'izquierda'),
    }
    expect(questHeaderProps(guide, [], giver).giver).toMatchObject({
      name: 'Hupe Esse',
      right: { src: '/api/media/file/derecha.webp' },
      left: { src: '/api/media/file/izquierda.webp' },
      coordinates: { x: 7, y: -19 },
    })
  })

  it('sin render, el PNJ va solo como texto: su nombre y la posición de inicio', () => {
    expect(questHeaderProps(guide, [], { name: 'x', renderRight: null }).giver).toEqual({
      name: 'Hupe Esse',
      coordinates: { x: 7, y: -19 },
    })
    // Sin PNJ de DofusDB, lo que Torre escribió en el resumen.
    expect(questHeaderProps(guide, []).giver).toEqual({
      name: 'Hupe Esse',
      coordinates: { x: 7, y: -19 },
    })
    // Sin nombre en el resumen, el del PNJ de DofusDB.
    const unnamed = { ...guide, summary: { ...guide.summary, startNpc: null } }
    expect(questHeaderProps(unnamed, [], { name: 'Hupe', renderRight: null }).giver?.name).toBe(
      'Hupe',
    )
    // Sin nombre en ningún sitio, no hay línea.
    expect(questHeaderProps(unnamed, []).giver).toBeUndefined()
  })

  it('sin el render de la izquierda, el móvil usa el otro', () => {
    const onlyRight = { name: 'x', renderRight: render(10, 'derecha'), renderLeft: null }
    expect(questHeaderProps(guide, [], onlyRight).giver?.left).toBeUndefined()
  })

  it('Prerrequisitos: una fila por línea, sin punto final; la misión previa lleva su icono y su guía', () => {
    const linked = [{ questId: 1975, slug: 'esto-hace-aguas' }]
    expect(questHeaderProps(guide, linked).prerequisites).toEqual([
      { label: 'Nivel mínimo 20', quest: false },
      { label: 'Esto hace aguas', href: '/esto-hace-aguas', quest: true },
    ])
    expect(questHeaderProps(guide, []).prerequisites[1]).toEqual({
      label: 'Esto hace aguas',
      quest: true,
    })
  })

  it('la misión previa de DofusDB lleva su ID, para marcarla si ya está hecha (QUEST-1)', () => {
    const withDofusId: GuideDoc = {
      ...guide,
      quest: {
        ...(guide.quest as object),
        prerequisites: [{ id: 7, dofusId: 1975, name: 'Esto hace aguas' }],
      },
    } as GuideDoc
    const linked = [{ questId: 7, slug: 'esto-hace-aguas' }]
    expect(questHeaderProps(withDofusId, linked).prerequisites[1]).toEqual({
      label: 'Esto hace aguas',
      href: '/esto-hace-aguas',
      quest: true,
      questId: 1975,
    })
    expect(questHeaderProps(withDofusId, []).prerequisites[1]).toEqual({
      label: 'Esto hace aguas',
      quest: true,
      questId: 1975,
    })
  })

  it('questDofusId: la misión de la guía por su ID de DofusDB, no el de Payload', () => {
    expect(questDofusId({ quest: { id: 50, dofusId: 1976, name: 'x' } } as GuideDoc)).toBe(1976)
    expect(questDofusId({ quest: { id: 50, name: 'x' } } as GuideDoc)).toBeNull()
    expect(questDofusId({ quest: 50 } as GuideDoc)).toBeNull()
  })

  describe('enlaces por título', () => {
    const titles = titleLinks({
      guides: [
        ['Barnabé en el espacio', 'barnabe-en-el-espacio', null, 50],
        ['Toma de conciencia', 'toma-de-conciencia', null, 100],
        ['Seis pies bajo tierra', 'seis-pies-bajo-tierra', null, 20],
        ['Esto hace aguas', 'esto-hace-aguas', null, 20],
        ['Nordalía', 'nordalia', null, 20],
        ['¡Kapla!', 'kapla', null, 20],
        ['¡Superviviente!', 'superviviente', null, 20],
        ['Tranquilidad', 'tranquilidad', null, 20],
        ['Los tótems de Maimane', 'los-totems-de-maimane', null, 20],
      ],
      achievements: [['Andaduras felinas', 'andaduras-felinas', 'Krosmoz', 4]],
      content: [['dofus', 'Dofus moteado', '/dofus-moteado', null]],
    })
    const withSummary = (summary: object): GuideDoc => ({
      ...guide,
      summary: { ...guide.summary, ...summary },
    })

    it('S1: una línea que es el título de una guía publicada enlaza aunque DofusDB no la liste', () => {
      const own = withSummary({ prerequisites: 'Barnabé en el espacio.' })
      expect(
        questHeaderProps(own, [], null, null, undefined, undefined, titles).prerequisites,
      ).toEqual([{ label: 'Barnabé en el espacio', href: '/barnabe-en-el-espacio', quest: true }])
    })

    it('S4: una línea que contiene un título publicado enlaza solo ese título, en la frase', () => {
      const own = withSummary({
        prerequisites:
          'Toma de conciencia en curso.\nLogro: Andaduras felinas.\nNordalía en curso.\n¡Kapla! o ¡Superviviente! completada.',
      })
      expect(
        questHeaderProps(own, [], null, null, undefined, undefined, titles).prerequisites,
      ).toEqual([
        {
          label: 'Toma de conciencia en curso',
          segments: [
            { text: 'Toma de conciencia', href: '/toma-de-conciencia' },
            { text: ' en curso' },
          ],
          quest: true,
        },
        {
          label: 'Logro: Andaduras felinas',
          segments: [
            { text: 'Logro: ' },
            { text: 'Andaduras felinas', href: '/andaduras-felinas' },
          ],
          quest: false,
        },
        {
          label: 'Nordalía en curso',
          segments: [{ text: 'Nordalía', href: '/nordalia' }, { text: ' en curso' }],
          quest: true,
        },
        {
          label: '¡Kapla! o ¡Superviviente! completada',
          segments: [
            { text: '¡' },
            { text: 'Kapla', href: '/kapla' },
            { text: '! o ¡' },
            { text: 'Superviviente', href: '/superviviente' },
            { text: '! completada' },
          ],
          quest: true,
        },
      ])
    })

    it('S4: un título de una palabra no enlaza con otras palabras que no son de marco', () => {
      const own = withSummary({ prerequisites: 'Tranquilidad absoluta en el bosque.' })
      expect(
        questHeaderProps(own, [], null, null, undefined, undefined, titles).prerequisites,
      ).toEqual([{ label: 'Tranquilidad absoluta en el bosque', quest: false }])
    })

    it('S4: Necesitarás enlaza los títulos de varias palabras de una nota sin cantidad', () => {
      const own = withSummary({
        needs: {
          notes:
            'Terminar la misión Los tótems de Maimane para continuar.\nTranquilidad absoluta en el bosque.\n1 × Terminar Los tótems de Maimane.',
        },
      })
      const { notes } = questHeaderProps(own, [], null, null, undefined, undefined, titles).needs
      expect(notes[0]).toMatchObject({
        label: 'Terminar la misión Los tótems de Maimane para continuar',
        segments: [
          { text: 'Terminar la misión ' },
          { text: 'Los tótems de Maimane', href: '/los-totems-de-maimane' },
          { text: ' para continuar' },
        ],
      })
      // Una palabra suelta fuera de Prerrequisitos y una fila con cantidad no se enlazan.
      expect(notes[1]).not.toHaveProperty('segments')
      expect(notes[2]).not.toHaveProperty('segments')
    })

    it('S4: una frase que nombra la propia guía no la enlaza', () => {
      const own = withSummary({
        prerequisites: 'Haber hecho Seis pies bajo tierra antes.',
        needs: { notes: 'Repetir Seis pies bajo tierra.' },
      })
      const header = questHeaderProps(own, [], null, null, undefined, undefined, titles)
      expect(header.prerequisites[0]).not.toHaveProperty('segments')
      expect(header.needs.notes[0]).not.toHaveProperty('segments')
    })

    it('S3: una nota de Necesitarás que es un título publicado lleva su enlace', () => {
      const own = withSummary({
        needs: { notes: 'Dofus moteado.\nHablar con Toma de conciencia.' },
      })
      const { notes } = questHeaderProps(own, [], null, null, undefined, undefined, titles).needs
      expect(notes[0]).toMatchObject({ label: 'Dofus moteado', href: '/dofus-moteado' })
      // Una frase con un título no lleva enlace de fila entera (sus títulos, en `segments`).
      expect(notes[1]).not.toHaveProperty('href')
    })

    it('S3: una nota de Recompensas que es un título publicado lleva su enlace', () => {
      const own = withSummary({ rewardNotes: 'Dofus moteado.\nUn emote.' })
      const { rewards } = questHeaderProps(own, [], null, null, undefined, undefined, titles)
      expect(rewards.notes).toEqual(['Dofus moteado', 'Un emote'])
      expect(rewards.noteLinks).toEqual({ 'Dofus moteado': '/dofus-moteado' })
    })

    it('una guía no se enlaza a sí misma', () => {
      const own = withSummary({ prerequisites: 'Seis pies bajo tierra.' })
      expect(
        questHeaderProps(own, [], null, null, undefined, undefined, titles).prerequisites,
      ).toEqual([{ label: 'Seis pies bajo tierra', quest: false }])
    })

    it('una misión previa de DofusDB sin guía publicada no toma otra página por su nombre', () => {
      const other = titleLinks({ guides: [['Hace aguas', 'hace-aguas', null, 10]] })
      expect(
        questHeaderProps(guide, [], null, null, undefined, undefined, other).prerequisites[1],
      ).toEqual({ label: 'Esto hace aguas', quest: true })
    })

    it('la misión previa de DofusDB sigue mandando: su enlace y su icono', () => {
      const linked = [{ questId: 1975, slug: 'esto-hace-aguas' }]
      expect(
        questHeaderProps(guide, linked, null, null, undefined, undefined, titles).prerequisites,
      ).toEqual([
        { label: 'Nivel mínimo 20', quest: false },
        { label: 'Esto hace aguas', href: '/esto-hace-aguas', quest: true },
      ])
    })
  })

  it('Necesitarás: los objetos sin los de misión y las notas, con su cantidad aparte', () => {
    expect(questHeaderProps(guide, []).needs).toEqual({
      items: [{ item: { name: 'Dofus Esmeralda' }, quantity: 1 }],
      notes: [{ quantity: 1, label: 'Combate (solo)', combat: true }],
    })
    const other = {
      ...guide,
      summary: { ...guide.summary, needs: { notes: 'Literalmente nada.\n2 x Combates.' } },
    }
    expect(questHeaderProps(other, []).needs.notes).toEqual([
      { label: 'Literalmente nada', combat: false },
      { quantity: 2, label: 'Combates', combat: true },
    ])
  })

  it('Necesitarás: una nota que repite un objeto no sale; con otra cantidad, la de Torre gana', () => {
    const notes =
      '1 x Dofus esmeralda.\n1 x Carta de Hupe.\n2 x Dofus Esmeralda (o la receta).\n1 x Combate (solo).'
    const repeated = {
      ...guide,
      summary: { ...guide.summary, needs: { ...guide.summary!.needs, notes } },
    }
    expect(questHeaderProps(repeated, []).needs).toEqual({
      items: [{ item: { name: 'Dofus Esmeralda' }, quantity: 1 }],
      notes: [
        // La Carta de Hupe es de misión y no sale como objeto: su nota se queda.
        { quantity: 1, label: 'Carta de Hupe', combat: false },
        { quantity: 2, label: 'Dofus Esmeralda (o la receta)', combat: false },
        { quantity: 1, label: 'Combate (solo)', combat: true },
      ],
    })
    const otherAmount = {
      ...guide,
      summary: {
        ...guide.summary,
        needs: { ...guide.summary!.needs, notes: '3 x Dofus Esmeralda.' },
      },
    }
    // Torre escribió otra cantidad que la enlazada: una sola fila, con la de la nota.
    expect(questHeaderProps(otherAmount, []).needs).toEqual({
      items: [{ item: { name: 'Dofus Esmeralda' }, quantity: 3 }],
      notes: [],
    })
  })

  describe('Necesitarás: una nota que nombra un objeto del juego', () => {
    const icon = (id: number): Media => ({
      id,
      alt: 'Arroz',
      url: `/api/media/file/item-${id}.png`,
      filename: `item-${id}.png`,
      mimeType: 'image/png',
      width: 128,
      height: 128,
      updatedAt: '',
      createdAt: '',
    })
    const withNotes = (notes: string): GuideDoc => ({
      ...guide,
      summary: { ...guide.summary, needs: { ...guide.summary!.needs, notes } },
    })
    // Lo que lee readNoteItems: el objeto por su nombre, tal como lo escribe la nota.
    const noteItems = new Map<string, NoteItemDoc>([
      ['Arroz', { ...item(7018, 'Arroz'), image: icon(80) }],
      ['Cerveza fuerte ligera', item(24021, 'Cerveza fuerte ligera')],
      ['Varita pitusa', { ...item(6896, 'Varita pitusa'), image: icon(81) }],
      ['Polvo oculto', { ...item(6000, 'Polvo oculto'), correction: { hidden: true } }],
    ])
    const header = (notes: string) =>
      questHeaderProps(withNotes(notes), [], null, null, new Map(), noteItems).needs

    it('sale como ese objeto, con su icono y su cantidad, detrás de los enlazados', () => {
      // «Una profecía bastante extraña»: el arroz y la cerveza se entregan en un diálogo, no
      // son objetivos de DofusDB, y Torre los escribió a mano.
      expect(header('50 x Arroz.\n1 x Cerveza fuerte ligera.\n1 x Combate (solo).')).toEqual({
        items: [
          { item: { name: 'Dofus Esmeralda' }, quantity: 1 },
          {
            item: {
              name: 'Arroz',
              icon: { src: '/api/media/file/item-80.png', width: 128, height: 128 },
            },
            quantity: 50,
          },
          { item: { name: 'Cerveza fuerte ligera' }, quantity: 1 },
        ],
        notes: [{ quantity: 1, label: 'Combate (solo)', combat: true }],
      })
    })

    it('con «X» mayúscula también sale como ese objeto («La grafiosis», «1 X Polvos mágicos»)', () => {
      expect(header('50 X Arroz.')).toEqual(header('50 x Arroz.'))
      expect(header('50 X Arroz.').notes).toEqual([])
    })

    it('con un paréntesis, casa por el nombre y el paréntesis va como detalle de su fila', () => {
      expect(header('1 x Varita pitusa (opcional).\n1 x Dofus Esmeralda (o la receta).')).toEqual({
        items: [
          // Ya enlazado con la misma cantidad: la nota no se repite y deja su detalle.
          { item: { name: 'Dofus Esmeralda' }, quantity: 1, detail: 'o la receta' },
          {
            item: {
              name: 'Varita pitusa',
              icon: { src: '/api/media/file/item-81.png', width: 128, height: 128 },
            },
            quantity: 1,
            detail: 'opcional',
          },
        ],
        notes: [],
      })
    })

    it('oculto por Torre, o con dos cantidades en notas, la nota se queda; si no, la de Torre gana', () => {
      expect(
        header('1 x Polvo oculto.\n2 x Dofus Esmeralda (o la receta).\n2 x Arroz.\n3 x Arroz.'),
      ).toEqual({
        items: [
          // Enlazado con 1: la nota de Torre dice 2 y gana, con su paréntesis.
          { item: { name: 'Dofus Esmeralda' }, quantity: 2, detail: 'o la receta' },
          {
            item: {
              name: 'Arroz',
              icon: { src: '/api/media/file/item-80.png', width: 128, height: 128 },
            },
            quantity: 2,
          },
        ],
        notes: [
          { quantity: 1, label: 'Polvo oculto', combat: false },
          // Dos notas con cantidades que no casan: la primera manda y la otra se ve.
          { quantity: 3, label: 'Arroz', combat: false },
        ],
      })
    })

    it('sin cantidad, sale como el objeto sin inventarle una; la nota que no es objeto se queda', () => {
      // «Elixir de Arakna (cuantos más mejor).»: Torre no dice cuántos, la fila tampoco.
      expect(
        header('Arroz.\nVarita pitusa (cuantas más mejor).\nDofus Esmeralda.\nHechizo.'),
      ).toEqual({
        items: [
          // Ya enlazado: la nota sin cantidad lo nombra y no se repite.
          { item: { name: 'Dofus Esmeralda' }, quantity: 1 },
          {
            item: {
              name: 'Arroz',
              icon: { src: '/api/media/file/item-80.png', width: 128, height: 128 },
            },
          },
          {
            item: {
              name: 'Varita pitusa',
              icon: { src: '/api/media/file/item-81.png', width: 128, height: 128 },
            },
            detail: 'cuantas más mejor',
          },
        ],
        notes: [{ label: 'Hechizo', combat: false }],
      })
    })

    it('el mismo objeto sin cantidad y con ella es una sola fila, con la cantidad', () => {
      expect(header('Arroz.\n2 x Arroz.').items).toEqual([
        { item: { name: 'Dofus Esmeralda' }, quantity: 1 },
        {
          item: {
            name: 'Arroz',
            icon: { src: '/api/media/file/item-80.png', width: 128, height: 128 },
          },
          quantity: 2,
        },
      ])
    })

    it('casa sin mirar mayúsculas ni tildes, y la fila lleva el nombre del juego', () => {
      expect(header('6 x arróz.').items).toEqual([
        { item: { name: 'Dofus Esmeralda' }, quantity: 1 },
        {
          item: {
            name: 'Arroz',
            icon: { src: '/api/media/file/item-80.png', width: 128, height: 128 },
          },
          quantity: 6,
        },
      ])
    })

    it('una nota que acaba en dos puntos y las que presenta se quedan como notas, en orden', () => {
      // «1 x Varita ósea (o la receta):» y sus ingredientes: la varita O su receta, no la
      // varita Y sus ingredientes. Lo de antes de esa nota sí sale como objeto.
      expect(
        header(
          '50 x Arroz.\n1 x Varita pitusa (o la receta):\n1 x Cerveza fuerte ligera.\n' +
            'Ten preparado esto:\n1 x Cerveza fuerte ligera.',
        ),
      ).toEqual({
        items: [
          { item: { name: 'Dofus Esmeralda' }, quantity: 1 },
          {
            item: {
              name: 'Arroz',
              icon: { src: '/api/media/file/item-80.png', width: 128, height: 128 },
            },
            quantity: 50,
          },
        ],
        notes: [
          { quantity: 1, label: 'Varita pitusa (o la receta):', combat: false },
          { quantity: 1, label: 'Cerveza fuerte ligera', combat: false },
          { label: 'Ten preparado esto:', combat: false },
          { quantity: 1, label: 'Cerveza fuerte ligera', combat: false },
        ],
      })
    })

    it('dentro de un bloque solo se quita la nota que repite un objeto enlazado, como antes', () => {
      // El arroz de antes del bloque sale de una nota, no está enlazado: su ingrediente se
      // queda en la receta. El Dofus Esmeralda enlazado con la misma cantidad se quita (#328).
      expect(
        header('50 x Arroz.\n1 x Varita pitusa (o la receta):\n50 x Arroz.\n1 x Dofus Esmeralda.'),
      ).toEqual({
        items: [
          { item: { name: 'Dofus Esmeralda' }, quantity: 1 },
          {
            item: {
              name: 'Arroz',
              icon: { src: '/api/media/file/item-80.png', width: 128, height: 128 },
            },
            quantity: 50,
          },
        ],
        notes: [
          { quantity: 1, label: 'Varita pitusa (o la receta):', combat: false },
          { quantity: 50, label: 'Arroz', combat: false },
        ],
      })
    })

    it('un bloque sin cantidad acaba en la primera línea con cantidad: desde ahí, objetos', () => {
      // /mediante-este-juramento-se-escribe-el-mundo: las tres misiones son notas y los
      // recursos de después, objetos con su icono.
      const opener =
        'No es requisito para empezar la misión, pero DURANTE la misión te pedirá haber completado las siguientes misiones:'
      const withPepita = new Map(noteItems).set('Pepita', item(7100, 'Pepita'))
      const needs = questHeaderProps(
        withNotes(
          `${opener}\nUn viaje inesperado\nLa prueba del fuego\n200 x Pepita.\n50 x Arroz.`,
        ),
        [],
        null,
        null,
        new Map(),
        withPepita,
      ).needs
      expect(needs.items.map((row) => [row.item.name, row.quantity])).toEqual([
        ['Dofus Esmeralda', 1],
        ['Pepita', 200],
        ['Arroz', 50],
      ])
      expect(needs.notes).toEqual([
        { label: opener, combat: false },
        { label: 'Un viaje inesperado', combat: false },
        { label: 'La prueba del fuego', combat: false },
      ])
    })

    it('«ten preparado esto:» y su primera cantidad: el objeto sale y la presentación se queda', () => {
      const withOjo = new Map(noteItems).set('Ojo de arpilla', item(7200, 'Ojo de arpilla'))
      const needs = questHeaderProps(
        withNotes('Para estar seguros, ten preparado esto:\n3 x Ojo de arpilla.'),
        [],
        null,
        null,
        new Map(),
        withOjo,
      ).needs
      expect(needs.items.map((row) => [row.item.name, row.quantity])).toEqual([
        ['Dofus Esmeralda', 1],
        ['Ojo de arpilla', 3],
      ])
      expect(needs.notes).toEqual([
        { label: 'Para estar seguros, ten preparado esto:', combat: false },
      ])
    })

    it('«uno de estos 3:» con kamas y un combate: la patata de después es objeto', () => {
      const withPatata = new Map(noteItems).set('Patata', item(7300, 'Patata'))
      const needs = questHeaderProps(
        withNotes(
          'Salir de prisión, necesitas uno de estos 3:\n32 000 Kamas.\n1 x Combate realizable en grupo.\n35 x Patata.',
        ),
        [],
        null,
        null,
        new Map(),
        withPatata,
      ).needs
      expect(needs.items.map((row) => [row.item.name, row.quantity])).toEqual([
        ['Dofus Esmeralda', 1],
        ['Patata', 35],
      ])
      expect(needs.notes).toEqual([
        { label: 'Salir de prisión, necesitas uno de estos 3:', combat: false },
        { label: '32 000 Kamas', combat: false },
        { quantity: 1, label: 'Combate realizable en grupo', combat: true },
      ])
    })

    it('dentro de un bloque la nota no cambia la cantidad del enlazado: es de la receta', () => {
      expect(header('1 x Varita pitusa (o la receta):\n5 x Dofus Esmeralda.')).toEqual({
        items: [{ item: { name: 'Dofus Esmeralda' }, quantity: 1 }],
        notes: [
          { quantity: 1, label: 'Varita pitusa (o la receta):', combat: false },
          { quantity: 5, label: 'Dofus Esmeralda', combat: false },
        ],
      })
    })

    it('un objeto de misión que nombra una nota sale como objeto de misión: icono y cantidad, sin copia', () => {
      const quest = new Map<string, NoteItemDoc>([
        ['Carta sellada', { ...item(9000, 'Carta sellada', 14), image: icon(82) }],
      ])
      const needs = questHeaderProps(
        withNotes('1 x Carta sellada.\n1 x Carta de Hupe.'),
        [],
        null,
        null,
        new Map(),
        quest,
      ).needs
      expect(needs).toEqual({
        items: [
          { item: { name: 'Dofus Esmeralda' }, quantity: 1 },
          {
            item: {
              name: 'Carta sellada',
              icon: { src: '/api/media/file/item-82.png', width: 128, height: 128 },
            },
            quantity: 1,
            quest: true,
          },
        ],
        // La Carta de Hupe está enlazada por DofusDB y ninguna nota la nombra del catálogo: se queda.
        notes: [{ quantity: 1, label: 'Carta de Hupe', combat: false }],
      })
    })

    it('una segunda nota del mismo objeto con otro paréntesis se queda para que se vea', () => {
      expect(header('1 x Varita pitusa (opcional).\n1 x Varita pitusa (para el paso 3).')).toEqual({
        items: [
          { item: { name: 'Dofus Esmeralda' }, quantity: 1 },
          {
            item: {
              name: 'Varita pitusa',
              icon: { src: '/api/media/file/item-81.png', width: 128, height: 128 },
            },
            quantity: 1,
            detail: 'opcional',
          },
        ],
        notes: [{ quantity: 1, label: 'Varita pitusa (para el paso 3)', combat: false }],
      })
    })

    it('un objeto ya enlazado que la nota escribe con otro nombre no sale dos veces', () => {
      // readNoteItems también encuentra un objeto por su nombre de DofusDB cuando Torre lo
      // corrigió: es el mismo objeto que la fila enlazada, con otro nombre.
      const renamed = new Map<string, NoteItemDoc>([
        ['Esmeralda vieja', { ...item(737, 'Esmeralda vieja'), correction: { name: 'X' } }],
      ])
      const needs = (notes: string) =>
        questHeaderProps(withNotes(notes), [], null, null, new Map(), renamed).needs
      expect(needs('1 x Esmeralda vieja (opcional).')).toEqual({
        items: [{ item: { name: 'Dofus Esmeralda' }, quantity: 1, detail: 'opcional' }],
        notes: [],
      })
      // Con otra cantidad, la nota gana también cuando nombra al objeto con otro nombre.
      expect(needs('2 x Esmeralda vieja.')).toEqual({
        items: [{ item: { name: 'Dofus Esmeralda' }, quantity: 2 }],
        notes: [],
      })
    })
  })

  it('guideNoteNames: los nombres que pueden ser un objeto, con y sin su paréntesis', () => {
    const notes =
      '50 x Arroz.\n1 x Varita pitusa (opcional).\nHechizo.\n1 x Mazmorra Kumijo.\n' +
      '1 x Combate (solo).\n1 x Varita ósea (o la receta para fabricarla):\n2 x Ámbar gris.'
    expect(guideNoteNames({ summary: { ...guide.summary, needs: { notes } } })).toEqual([
      'Arroz',
      'Varita pitusa (opcional)',
      'Varita pitusa',
      // Sin cantidad también: «Hechizo.» se busca y, si no es un objeto, se queda como nota.
      'Hechizo',
      // Una nota que acaba en dos puntos presenta las siguientes: ni ella ni ellas son objetos.
    ])
  })

  it('Necesitarás: una nota de mazmorra lleva el jefe que nombra, o el icono si no nombra una', () => {
    const notes = '1 x Mazmorra Kumijo.\nMazmorras nivel 200\n1 x Combate en la mazmorra.\nHechizo.'
    const dungeonGuide = { ...guide, summary: { ...guide.summary, needs: { notes } } }
    const kumijo = render(9, 'monster-2097')
    const header = questHeaderProps(
      dungeonGuide,
      [],
      null,
      null,
      new Map([['mazmorra kumijo', kumijo]]),
    )
    expect(header.needs.notes).toEqual([
      {
        quantity: 1,
        label: 'Mazmorra Kumijo',
        combat: false,
        dungeon: true,
        boss: expect.objectContaining({ src: '/api/media/file/monster-2097.webp' }),
      },
      { label: 'Mazmorras nivel 200', combat: false, dungeon: true },
      // Dice «mazmorra»: va como mazmorra aunque también diga «combate», como en el logro.
      { quantity: 1, label: 'Combate en la mazmorra', combat: true, dungeon: true },
      { label: 'Hechizo', combat: false },
    ])
    // Las que se buscan: solo las de mazmorra, sin cantidad.
    expect(guideDungeonNotes(dungeonGuide)).toEqual([
      'Mazmorra Kumijo',
      'Mazmorras nivel 200',
      'Combate en la mazmorra',
    ])
  })

  it('Recompensas: el rango de XP, los kamas y los objetos en el orden de Torre', () => {
    expect(questHeaderProps(withData, []).rewards).toEqual({
      xp: { min: 9800, max: 16380 },
      kamas: 390,
      items: [
        { item: { name: 'Pico de tofu' }, quantity: 2 },
        { item: { name: 'Intestino de araknáusea' }, quantity: 1 },
      ],
      notes: [],
    })
  })

  it('sin XP mínima, o igual a la máxima, una sola cifra', () => {
    expect(questHeaderProps(guide, []).rewards.xp).toEqual({ max: 16380 })
    const same = structuredClone(withData)
    ;(same.quest as { rewards: { experienceMin: number } }).rewards.experienceMin = 16380
    expect(questHeaderProps(same, []).rewards.xp).toEqual({ max: 16380 })
  })

  it('las recompensas de Torre ganan a las de DofusDB, campo a campo', () => {
    const torre = structuredClone(withData)
    torre.summary = {
      ...torre.summary,
      rewardExperience: 15000,
      rewardKamas: 400,
      rewardItems: [{ item: item(500, 'Ala de tofu'), quantity: 3 }],
      rewardNotes: 'Emote: Facepalm.\n\n',
    }
    expect(questHeaderProps(torre, []).rewards).toEqual({
      // Su XP va sin la mínima de DofusDB: sería mezclar dos cifras que no casan.
      xp: { max: 15000 },
      kamas: 400,
      items: [{ item: { name: 'Ala de tofu' }, quantity: 3 }],
      notes: ['Emote: Facepalm'],
    })
  })

  it('su XP mínima va con su XP; lo que deja vacío lo pone DofusDB', () => {
    const torre = structuredClone(withData)
    torre.summary = { ...torre.summary, rewardExperience: 15000, rewardExperienceMin: 9000 }
    expect(questHeaderProps(torre, []).rewards).toEqual({
      xp: { min: 9000, max: 15000 },
      kamas: 390,
      items: [
        { item: { name: 'Pico de tofu' }, quantity: 2 },
        { item: { name: 'Intestino de araknáusea' }, quantity: 1 },
      ],
      notes: [],
    })
  })

  it('un 0 de Torre quita la cifra: no la rellena DofusDB', () => {
    const torre = structuredClone(withData)
    torre.summary = { ...torre.summary, rewardExperience: 0, rewardKamas: 0 }
    const rewards = questHeaderProps(torre, []).rewards
    expect(rewards.xp).toBeUndefined()
    expect(rewards.kamas).toBeUndefined()
  })

  it('un objeto que Torre ocultó no sale en sus recompensas', () => {
    const torre = structuredClone(withData)
    torre.summary = {
      ...torre.summary,
      rewardItems: [
        { item: { ...item(500, 'Ala de tofu'), correction: { hidden: true } }, quantity: 1 },
      ],
    }
    expect(questHeaderProps(torre, []).rewards.items).toEqual([])
  })

  it('una fila sin objeto (un borrador: Payload no exige required) no rompe la página', () => {
    const torre = structuredClone(withData)
    torre.summary = {
      ...torre.summary,
      rewardItems: [
        { item: null, quantity: 1 },
        { item: item(500, 'Ala de tofu'), quantity: 2 },
      ] as never,
    }
    expect(questHeaderProps(torre, []).rewards.items).toEqual([
      { item: { name: 'Ala de tofu' }, quantity: 2 },
    ])
  })

  it('sin misión, sus recompensas en campos, sin sus líneas de texto', () => {
    const noQuest = {
      ...guide,
      quest: null,
      summary: { rewards: '2 000 XP.\n', rewardExperience: 2000 },
    }
    expect(questHeaderProps(noQuest, []).rewards).toEqual({
      xp: { max: 2000 },
      items: [],
      notes: [],
    })
  })

  it('sin recompensas de DofusDB, las líneas que escribió Torre, sin inventar filas', () => {
    const noQuest = {
      ...guide,
      quest: null,
      summary: { rewards: '2 000 XP.\n\n1 x Pico de tofu.\n' },
    }
    expect(questHeaderProps(noQuest, []).rewards).toEqual({
      items: [],
      notes: ['2 000 XP', '1 x Pico de tofu'],
    })
  })
})

describe('questHeaderProps por tramos de nivel', () => {
  const coupon = (id: number, name: string) => ({ item: item(id, name), quantity: 5 })
  const tier = (levelMin: number, levelMax: number, id: number, name: string) => ({
    levelMin,
    levelMax,
    experience: levelMax * 10_000,
    kamas: levelMax * 100,
    items: [coupon(id, name)],
  })
  // La crisis de fe: una recompensa por tramo, y la del nivel 200 en las cifras de siempre.
  const event: GuideDoc = {
    ...guide,
    quest: {
      id: 2056,
      name: 'La crisis de fe',
      rewards: {
        experience: 2_000_000,
        experienceMin: 2_000_000,
        kamas: 20_000,
        items: [coupon(3, 'Cupón praliné')],
        byLevel: [
          tier(1, 109, 1, 'Cupón chocolate'),
          tier(110, 179, 2, 'Cupón avellana'),
          tier(180, 200, 3, 'Cupón praliné'),
        ],
      },
    },
    summary: { rewardNotes: 'Emote: Saludar.' },
  }

  it('con dos tramos o más, un grupo por tramo en vez de XP, kamas y objetos sueltos', () => {
    expect(questHeaderProps(event, []).rewards).toEqual({
      levels: [
        {
          levelMin: 1,
          levelMax: 109,
          xp: 1_090_000,
          kamas: 10_900,
          items: [{ item: { name: 'Cupón chocolate' }, quantity: 5 }],
        },
        {
          levelMin: 110,
          levelMax: 179,
          xp: 1_790_000,
          kamas: 17_900,
          items: [{ item: { name: 'Cupón avellana' }, quantity: 5 }],
        },
        {
          levelMin: 180,
          levelMax: 200,
          xp: 2_000_000,
          kamas: 20_000,
          items: [{ item: { name: 'Cupón praliné' }, quantity: 5 }],
        },
      ],
      items: [],
      notes: ['Emote: Saludar'],
    })
  })

  it('los tramos de Torre ganan a los de DofusDB', () => {
    const torre = structuredClone(event)
    torre.summary = {
      ...torre.summary,
      rewardLevels: [tier(1, 99, 1, 'Cupón chocolate'), tier(100, 200, 3, 'Cupón praliné')],
    }
    const levels = questHeaderProps(torre, []).rewards.levels
    expect(levels?.map(({ levelMin, levelMax }) => [levelMin, levelMax])).toEqual([
      [1, 99],
      [100, 200],
    ])
  })

  it('un tramo sin XP ni kamas solo lleva sus objetos; los ocultos no salen', () => {
    const torre = structuredClone(event)
    torre.summary = {
      ...torre.summary,
      rewardLevels: [
        { levelMin: 1, levelMax: 109, experience: 0, items: [coupon(1, 'Cupón chocolate')] },
        {
          levelMin: 110,
          levelMax: 200,
          kamas: 5,
          items: [
            { item: { ...item(2, 'Cupón avellana'), correction: { hidden: true } }, quantity: 1 },
          ],
        },
      ],
    }
    expect(questHeaderProps(torre, []).rewards.levels).toEqual([
      { levelMin: 1, levelMax: 109, items: [{ item: { name: 'Cupón chocolate' }, quantity: 5 }] },
      { levelMin: 110, levelMax: 200, kamas: 5, items: [] },
    ])
  })

  it('con un solo tramo de Torre, las recompensas de siempre', () => {
    const torre = structuredClone(event)
    torre.summary = { ...torre.summary, rewardLevels: [tier(1, 200, 1, 'Cupón chocolate')] }
    const rewards = questHeaderProps(torre, []).rewards
    expect(rewards.levels).toBeUndefined()
    expect(rewards).toMatchObject({ xp: { max: 2_000_000 }, kamas: 20_000 })
  })
})

describe('questGiverId', () => {
  it('el PNJ de la primera posición de inicio que lo tiene', () => {
    const quest = { id: 1976, startPositions: [{ npcId: null }, { npcId: 4412 }, { npcId: 1 }] }
    expect(questGiverId({ ...guide, quest })).toBe(4412)
    expect(questGiverId(guide)).toBeNull()
    expect(questGiverId({ ...guide, quest: null })).toBeNull()
  })
})

describe('prerequisiteQuestIds', () => {
  it('las misiones previas pobladas, para buscar sus guías', () => {
    expect(prerequisiteQuestIds(guide)).toEqual([1975])
    expect(prerequisiteQuestIds({ ...guide, quest: null })).toEqual([])
  })
})

/** Los bloques de una guía sin pasos: todo el cuerpo es prosa, en la entrada. */
function guideBlocks(doc: GuideDoc) {
  const content = guideContent(doc)
  expect(content.steps).toEqual([])
  expect(content.outro).toEqual([])
  return content.intro
}

describe('guideContent sin pasos', () => {
  const image = {
    id: 5,
    alt: 'Hupe Esse en la biblioteca',
    url: '/api/media/file/hupe.webp',
    width: 800,
    height: 551,
    updatedAt: '2026-11-05T00:00:00.000Z',
    createdAt: '2026-11-05T00:00:00.000Z',
  } satisfies Media

  it('cada bloque del cuerpo, en orden, con lo que necesita su componente', () => {
    const blocks = guideBlocks({
      ...guide,
      body: [
        { blockType: 'richText', id: 'a', content: richText('Habla con Hupe Esse [7,-19].') },
        { blockType: 'image', id: 'b', image, caption: 'Hupe Esse.' },
        { blockType: 'video', id: 'c', url: 'https://youtu.be/VaY3tyYTq4A', title: 'El vídeo' },
        { blockType: 'callout', id: 'd', variant: 'warning', content: richText('Ojo.') },
      ],
    })
    expect(blocks).toEqual([
      { kind: 'richText', key: 'a', content: richText('Habla con Hupe Esse [7,-19].') },
      {
        kind: 'image',
        key: 'b',
        image: { src: '/api/media/file/hupe.webp', width: 800, height: 551 },
        alt: 'Hupe Esse en la biblioteca',
        caption: 'Hupe Esse.',
        // La primera captura puede quedar en la primera pantalla del móvil: es la LCP.
        priority: true,
      },
      { kind: 'video', key: 'c', url: 'https://youtu.be/VaY3tyYTq4A', title: 'El vídeo' },
      { kind: 'callout', key: 'd', variant: 'warning', content: richText('Ojo.') },
    ])
  })

  const upload = {
    type: 'upload',
    version: 1,
    relationTo: 'media',
    value: image,
    fields: null,
  }
  const textWithImage = {
    root: {
      ...richText('Mira la captura.').root,
      children: [...richText('Mira la captura.').root.children, upload],
    },
  }

  it('la primera imagen del cuerpo va con prioridad aunque esté dentro de un texto', () => {
    const blocks = guideBlocks({
      ...guide,
      body: [
        { blockType: 'richText', id: 'a', content: richText('Sin imagen.') },
        { blockType: 'richText', id: 'b', content: textWithImage },
        { blockType: 'image', id: 'c', image },
      ],
    })
    expect(blocks[0]).not.toHaveProperty('priorityImage')
    expect(blocks[1]).toMatchObject({ kind: 'richText', priorityImage: true })
    expect(blocks[2]).toMatchObject({ kind: 'image', priority: false })
  })

  it('si el bloque Imagen va antes, la imagen del texto ya no va con prioridad', () => {
    const blocks = guideBlocks({
      ...guide,
      body: [
        { blockType: 'image', id: 'a', image },
        { blockType: 'richText', id: 'b', content: textWithImage },
      ],
    })
    expect(blocks[0]).toMatchObject({ kind: 'image', priority: true })
    expect(blocks[1]).not.toHaveProperty('priorityImage')
  })

  it('una imagen sin archivo dentro de un texto no se lleva la prioridad', () => {
    const unpopulated = {
      root: { ...richText('x').root, children: [{ ...upload, value: 5 }] },
    }
    const blocks = guideBlocks({
      ...guide,
      body: [
        { blockType: 'richText', id: 'a', content: unpopulated },
        { blockType: 'image', id: 'b', image },
      ],
    })
    expect(blocks[0]).not.toHaveProperty('priorityImage')
    expect(blocks[1]).toMatchObject({ priority: true })
  })

  it('solo la primera captura va con prioridad', () => {
    const blocks = guideBlocks({
      ...guide,
      body: [
        { blockType: 'image', image },
        { blockType: 'image', image },
      ],
    })
    expect(blocks.map((block) => block.kind === 'image' && block.priority)).toEqual([true, false])
  })

  it('un vídeo sin título usa el de la guía; una imagen sin archivo se salta', () => {
    const blocks = guideBlocks({
      ...guide,
      body: [
        { blockType: 'image', image: 5 },
        { blockType: 'video', url: 'https://youtu.be/VaY3tyYTq4A' },
      ],
    })
    expect(blocks).toEqual([
      {
        kind: 'video',
        key: '1',
        url: 'https://youtu.be/VaY3tyYTq4A',
        title: 'Vídeo de la guía: Seis pies bajo tierra',
      },
    ])
  })

  it('una imagen sin texto alternativo usa su pie y, sin pie, el título de la guía', () => {
    const blank = { ...image, alt: null }
    const blocks = guideBlocks({
      ...guide,
      body: [
        { blockType: 'image', id: 'a', image: blank, caption: 'Hupe Esse.' },
        { blockType: 'image', id: 'b', image: { ...blank, alt: '  ' } },
      ],
    })
    expect(blocks).toMatchObject([
      { kind: 'image', alt: 'Hupe Esse.' },
      { kind: 'image', alt: 'Seis pies bajo tierra' },
    ])
  })

  it('usa las variantes que Payload generó al subir: el WebP más ancho y los srcset', () => {
    const size = (format: string, width: number) => ({
      url: `/api/media/file/hupe-${width}.${format}`,
      width,
      height: Math.round((width * 551) / 800),
    })
    const withSizes = {
      ...image,
      sizes: {
        'avif-480': size('avif', 480),
        'webp-480': size('webp', 480),
        'avif-800': size('avif', 800),
        'webp-800': size('webp', 800),
      },
    }
    const [block] = guideBlocks({ ...guide, body: [{ blockType: 'image', image: withSizes }] })
    expect(block).toMatchObject({
      image: {
        src: '/api/media/file/hupe-800.webp',
        avif: '/api/media/file/hupe-800.avif',
        srcSet: [
          { src: '/api/media/file/hupe-480.webp', width: 480 },
          { src: '/api/media/file/hupe-800.webp', width: 800 },
        ],
      },
    })
  })
})

describe('guideContent con pasos', () => {
  const image = {
    id: 5,
    alt: 'Hupe Esse en la biblioteca',
    url: '/api/media/file/hupe.webp',
    width: 800,
    height: 551,
    updatedAt: '2026-11-05T00:00:00.000Z',
    createdAt: '2026-11-05T00:00:00.000Z',
  } satisfies Media

  it('parte el cuerpo en entrada, pasos y cierre', () => {
    const content = guideContent({
      ...guide,
      body: [
        { blockType: 'richText', id: 'a', content: richText('Una misión corta.') },
        {
          blockType: 'step',
          id: 'p1',
          x: 7,
          y: -19,
          body: [{ blockType: 'richText', id: 'p1a', content: richText('En la biblioteca.') }],
        },
        { blockType: 'step', id: 'p2', x: null, y: null, body: [] },
        { blockType: 'richText', id: 'z', content: richText('Aquí termina la misión.') },
      ],
    })
    expect(content).toEqual({
      intro: [{ kind: 'richText', key: 'a', content: richText('Una misión corta.') }],
      steps: [
        {
          key: 'p1',
          coordinates: { x: 7, y: -19 },
          blocks: [{ kind: 'richText', key: 'p1a', content: richText('En la biblioteca.') }],
        },
        { key: 'p2', blocks: [] },
      ],
      outro: [{ kind: 'richText', key: 'z', content: richText('Aquí termina la misión.') }],
    })
  })

  it('un bloque suelto entre dos pasos se queda al final del paso anterior, en su orden', () => {
    const { steps, outro } = guideContent({
      ...guide,
      body: [
        { blockType: 'step', id: 'p1', body: [] },
        { blockType: 'callout', id: 'c', variant: 'tip', content: richText('Ojo.') },
        { blockType: 'step', id: 'p2', body: [] },
      ],
    })
    expect(steps.map((step) => step.blocks.map((block) => block.key))).toEqual([['c'], []])
    expect(outro).toEqual([])
  })

  it('la primera imagen en el orden del documento va con prioridad, también dentro de un paso', () => {
    const { intro, steps, outro } = guideContent({
      ...guide,
      body: [
        { blockType: 'richText', id: 'a', content: richText('Sin imagen.') },
        {
          blockType: 'step',
          id: 'p1',
          body: [
            { blockType: 'image', id: 'i1', image },
            { blockType: 'image', id: 'i2', image },
          ],
        },
        { blockType: 'image', id: 'i3', image },
      ],
    })
    expect(intro[0]).not.toHaveProperty('priorityImage')
    expect(steps[0]?.blocks.map((block) => block.kind === 'image' && block.priority)).toEqual([
      true,
      false,
    ])
    expect(outro[0]).toMatchObject({ kind: 'image', priority: false })
  })

  it('sin X e Y juntas no hay chip', () => {
    const { steps } = guideContent({
      ...guide,
      body: [
        { blockType: 'step', x: 3, y: null },
        { blockType: 'step', x: 0, y: 0 },
      ],
    })
    expect(steps[0]).toEqual({ key: '0', blocks: [] })
    expect(steps[1]).toEqual({ key: '1', coordinates: { x: 0, y: 0 }, blocks: [] })
  })
})

describe('iconos de los objetos y monstruos', () => {
  const icon = (id: number): Media => ({
    id,
    alt: 'Pico de tofu',
    url: `/api/media/file/item-${id}.png`,
    filename: `item-${id}.png`,
    mimeType: 'image/png',
    width: 128,
    height: 128,
    updatedAt: '',
    createdAt: '',
  })

  it('cada objeto de Recompensas y Necesitarás lleva su icono importado; sin él, nada', () => {
    const withIcons: GuideDoc = {
      ...guide,
      quest: {
        id: 1976,
        rewards: {
          experience: 16380,
          items: [
            { item: { ...item(366, 'Pico de tofu'), image: icon(70) }, quantity: 1 },
            { item: item(373, 'Intestino de araknáusea'), quantity: 1 },
          ],
        },
      },
      summary: {
        needs: {
          items: [{ item: { ...item(737, 'Dofus Esmeralda'), image: icon(71) }, quantity: 1 }],
        },
      },
    }
    const header = questHeaderProps(withIcons, [])
    expect(header.rewards.items).toEqual([
      { item: { name: 'Intestino de araknáusea' }, quantity: 1 },
      {
        item: {
          name: 'Pico de tofu',
          icon: { src: '/api/media/file/item-70.png', width: 128, height: 128 },
        },
        quantity: 1,
      },
    ])
    expect(header.needs.items[0]!.item.icon).toMatchObject({ src: '/api/media/file/item-71.png' })
  })

  it('un bloque Combate da sus monstruos con nombre, cantidad e imagen', () => {
    const content = guideContent({
      ...guide,
      body: [
        {
          blockType: 'fight',
          id: 'f',
          monsters: [
            { monster: { id: 1, name: 'Ramán famélico', image: icon(72) }, quantity: 1 },
            { monster: { id: 2, name: 'Milirrata famélica' }, quantity: 2 },
            // Sin poblar: no hay nombre que enseñar.
            { monster: 3, quantity: 1 },
          ],
        },
        // Sin ningún monstruo poblado, el bloque no se pinta.
        { blockType: 'fight', id: 'g', monsters: [{ monster: 4, quantity: 1 }] },
      ],
    })
    expect(content.intro).toEqual([
      {
        kind: 'fight',
        key: 'f',
        monsters: [
          {
            item: {
              name: 'Ramán famélico',
              icon: { src: '/api/media/file/item-72.png', width: 128, height: 128 },
            },
            quantity: 1,
          },
          { item: { name: 'Milirrata famélica' }, quantity: 2 },
        ],
      },
    ])
  })
})

describe('la corrección de Torre gana a DofusDB en la guía', () => {
  const icon = (id: number): Media => ({
    id,
    alt: 'De Torre',
    url: `/api/media/file/torre-${id}.png`,
    filename: `torre-${id}.png`,
    mimeType: 'image/png',
    width: 128,
    height: 128,
    updatedAt: '',
    createdAt: '',
  })

  it('el nivel de la misión que corrigió Torre', () => {
    const quest = guide.quest as Exclude<GuideDoc['quest'], number | null | undefined>
    expect(guideLevel({ ...guide, quest: { ...quest, correction: { level: 22 } } })).toBe(22)
  })

  it('el PNJ: su nombre y su imagen corregidos; oculto, sin render', () => {
    const giver = { name: 'Hupe', renderRight: render(1, 'r'), renderLeft: render(2, 'l') }
    const plain = { ...guide, summary: { ...guide.summary, startNpc: null } }
    const fixed = questHeaderProps(plain, [], {
      ...giver,
      correction: { name: 'Hupe Esse', image: icon(9) },
    })
    expect(fixed.giver).toMatchObject({
      name: 'Hupe Esse',
      right: { src: '/api/media/file/torre-9.png' },
      left: { src: '/api/media/file/torre-9.png' },
    })
    const hidden = questHeaderProps(guide, [], { ...giver, correction: { hidden: true } })
    expect(hidden.giver).toEqual({ name: 'Hupe Esse', coordinates: { x: 7, y: -19 } })
  })

  it('los objetos de Necesitarás y Recompensas: nombre e icono corregidos; ocultos, fuera', () => {
    const withFixes: GuideDoc = {
      ...guide,
      quest: {
        id: 1976,
        rewards: {
          items: [
            { item: { ...item(366, 'Pico'), correction: { name: 'Pico de tofu' } }, quantity: 1 },
            { item: { ...item(373, 'Intestino'), correction: { hidden: true } }, quantity: 1 },
          ],
        },
      },
      summary: {
        needs: {
          items: [
            {
              item: {
                ...item(737, 'Dofus'),
                correction: { name: 'Dofus Esmeralda', image: icon(8) },
              },
              quantity: 1,
            },
            { item: { ...item(738, 'Oculto'), correction: { hidden: true } }, quantity: 1 },
          ],
        },
      },
    }
    const header = questHeaderProps(withFixes, [])
    expect(header.rewards.items).toEqual([{ item: { name: 'Pico de tofu' }, quantity: 1 }])
    expect(header.needs.items).toEqual([
      {
        item: {
          name: 'Dofus Esmeralda',
          icon: { src: '/api/media/file/torre-8.png', width: 128, height: 128 },
        },
        quantity: 1,
      },
    ])
  })

  it('la tarjeta de la siguiente misión lleva el nivel que Torre escribió en su guía', () => {
    const card = nextQuestCard(
      { name: 'Siguiente', levelMin: 20 },
      { title: 'Siguiente', slug: 'siguiente', body: [], summary: { level: 24 } },
    )
    expect(card?.level).toBe(24)
  })

  it('la tarjeta de la siguiente misión lleva el nivel corregido', () => {
    const card = nextQuestCard(
      { name: 'Siguiente', levelMin: 20, correction: { level: 21 } },
      { title: 'Siguiente', slug: 'siguiente', body: [] },
    )
    expect(card?.level).toBe(21)
  })

  it('un combate: el monstruo corregido; uno oculto no sale', () => {
    const content = guideContent({
      ...guide,
      body: [
        {
          blockType: 'fight',
          id: 'f',
          monsters: [
            {
              monster: { id: 1, name: 'Raman', correction: { name: 'Ramán famélico' } },
              quantity: 1,
            },
            { monster: { id: 2, name: 'Oculto', correction: { hidden: true } }, quantity: 2 },
          ],
        },
      ],
    })
    expect(content.intro).toEqual([
      { kind: 'fight', key: 'f', monsters: [{ item: { name: 'Ramán famélico' }, quantity: 1 }] },
    ])
  })
})

describe('nextQuestCard', () => {
  const art = {
    id: 9,
    alt: 'Kerubim en su casa',
    url: '/api/media/file/kerubim.webp',
    width: 1069,
    height: 769,
    updatedAt: '',
    createdAt: '',
  } satisfies Media
  const quest = {
    name: 'El cazador cazado',
    levelMin: 25,
    startPositions: [{ npcName: 'Kerubim Crepin', x: 3, y: -17 }],
  }
  const nextGuide = {
    title: 'El cazador cazado',
    slug: 'el-cazador-cazado',
    body: [
      { blockType: 'richText' as const, id: 'a', content: richText('Habla con Kerubim.') },
      {
        blockType: 'step' as const,
        id: 's',
        x: 3,
        y: -17,
        body: [{ blockType: 'image' as const, id: 'i', image: art }],
      },
    ],
  }

  it('la siguiente misión del logro: título, enlace, nivel, quién la da y dónde, y su primera captura', () => {
    expect(nextQuestCard(quest, nextGuide)).toEqual({
      title: 'El cazador cazado',
      href: '/el-cazador-cazado',
      level: 25,
      npc: 'Kerubim Crepin',
      coordinates: { x: 3, y: -17 },
      art: { src: '/api/media/file/kerubim.webp', width: 1069, height: 769 },
    })
  })

  describe('el arte es la primera imagen en orden de lectura', () => {
    const other = { ...art, id: 10, url: '/api/media/file/otra.webp' }
    const withUpload = (image: Media) => ({
      root: {
        type: 'root',
        format: '' as const,
        indent: 0,
        version: 1,
        direction: 'ltr' as const,
        children: [{ type: 'upload', version: 1, relationTo: 'media', value: image }],
      },
    })
    const card = (body: unknown[]) =>
      nextQuestCard(quest, { ...nextGuide, body: body as NextGuideDoc['body'] })?.art?.src

    it('una imagen subida dentro de un texto, antes de los bloques Imagen', () => {
      expect(
        card([
          { blockType: 'richText', id: 'a', content: withUpload(other) },
          { blockType: 'image', id: 'i', image: art },
        ]),
      ).toBe('/api/media/file/otra.webp')
    })

    it('una imagen dentro de un aviso', () => {
      expect(
        card([
          { blockType: 'callout', id: 'c', variant: 'tip', content: withUpload(other) },
          { blockType: 'image', id: 'i', image: art },
        ]),
      ).toBe('/api/media/file/otra.webp')
    })

    it('una imagen subida en el texto de un paso', () => {
      expect(
        card([
          {
            blockType: 'step',
            id: 's',
            body: [
              { blockType: 'richText', id: 't', content: withUpload(other) },
              { blockType: 'image', id: 'i', image: art },
            ],
          },
        ]),
      ).toBe('/api/media/file/otra.webp')
    })

    it('una imagen sin archivo no cuenta: pasa a la siguiente', () => {
      expect(
        card([
          { blockType: 'richText', id: 'a', content: withUpload({ ...other, url: null }) },
          { blockType: 'image', id: 'i', image: art },
        ]),
      ).toBe('/api/media/file/kerubim.webp')
    })
  })

  it('sin guía publicada no hay tarjeta; sin nivel, PNJ o captura, la tarjeta no los lleva', () => {
    expect(nextQuestCard(quest, null)).toBeUndefined()
    expect(nextQuestCard({ name: 'x' }, { title: 'X', slug: 'x', body: [] })).toEqual({
      title: 'X',
      href: '/x',
    })
  })
})

describe('guideStart', () => {
  it('el PNJ y las coordenadas del inicio que guarda el resumen', () => {
    const guide = {
      title: 'x',
      slug: 'x',
      summary: { startNpc: ' Hupe Esse ', startX: 7, startY: -19 },
    }
    expect(guideStart(guide)).toEqual({ npc: 'Hupe Esse', x: 7, y: -19 })
  })

  it('sin PNJ o sin las dos coordenadas, nada', () => {
    expect(
      guideStart({ title: 'x', slug: 'x', summary: { startX: 7, startY: -19 } }),
    ).toBeUndefined()
    expect(
      guideStart({ title: 'x', slug: 'x', summary: { startNpc: 'Hupe Esse', startX: 7 } }),
    ).toBeUndefined()
    expect(guideStart({ title: 'x', slug: 'x' })).toBeUndefined()
  })
})

describe('guideSeo', () => {
  it('usa el SEO de la guía cuando lo tiene', () => {
    expect(
      guideSeo({ ...guide, seo: { metaTitle: 'Seis pies', metaDescription: 'Cómo hacerla.' } }),
    ).toEqual({ title: 'Seis pies', description: 'Cómo hacerla.' })
  })

  it('sin SEO, lo arma con el título, el nivel y la experiencia, como el autorrelleno', () => {
    expect(guideSeo(guide)).toEqual({
      title: 'Seis pies bajo tierra: guía de la misión de Dofus',
      description:
        'Guía paso a paso de la misión Seis pies bajo tierra de Dofus, de nivel 20: ' +
        'requisitos, recompensas (16 380 XP) y cómo completarla.',
    })
  })
})

describe('questHeaderProps: Recompensas con objetos', () => {
  const icon = (id: number): Media => ({
    id,
    alt: 'Toalla',
    url: `/api/media/file/item-${id}.png`,
    filename: `item-${id}.png`,
    mimeType: 'image/png',
    width: 128,
    height: 128,
    updatedAt: '',
    createdAt: '',
  })
  const withSummary = (summary: object): GuideDoc => ({
    ...guide,
    summary: { ...guide.summary, ...summary },
  })
  // Lo que lee readNoteItems con las notas de Recompensas.
  const noteItems = new Map<string, NoteItemDoc>([
    ['Toalla de playa', { ...item(8101, 'Toalla de playa'), image: icon(90) }],
    ['Globiluz obscuranti', { ...item(8102, 'Globiluz obscuranti'), image: icon(91) }],
    ['Bronceador', { ...item(8103, 'Bronceador'), correction: { hidden: true } }],
    ['Pico de tofu', item(366, 'Pico de tofu')],
    ['Varita pitusa', { ...item(6896, 'Varita pitusa'), image: icon(92) }],
  ])
  const rewardsOf = (summary: object, titles?: ReturnType<typeof titleLinks>) =>
    questHeaderProps(withSummary(summary), [], null, null, new Map(), noteItems, titles).rewards

  it('S6: una nota de Recompensas que nombra un objeto sale como ese objeto, con icono y cantidad', () => {
    const rewards = rewardsOf({ rewardNotes: '1 x Toalla de playa.\nUn emote.' })
    expect(rewards.items).toContainEqual({
      item: { name: 'Toalla de playa', icon: expect.objectContaining({ src: expect.any(String) }) },
      quantity: 1,
    })
    // La nota que era el objeto desaparece; las demás se quedan.
    expect(rewards.notes).toEqual(['Un emote'])
  })

  it('S6: sin cantidad en la nota, la fila no la inventa', () => {
    const { items, notes } = rewardsOf({ rewardNotes: 'Globiluz obscuranti.' })
    const row = items.find(({ item: found }) => found.name === 'Globiluz obscuranti')
    expect(row).toBeDefined()
    expect(row).not.toHaveProperty('quantity')
    expect(notes).toEqual([])
  })

  it('S6: casa como las notas de Necesitarás: sin tildes ni mayúsculas, y con su paréntesis aparte', () => {
    const { items, notes } = rewardsOf({
      rewardNotes: '2 × TOALLA DE PLAYA\n1 x Varita pitusa (opcional).',
    })
    expect(items.slice(-2)).toEqual([
      { item: expect.objectContaining({ name: 'Toalla de playa' }), quantity: 2 },
      { item: expect.objectContaining({ name: 'Varita pitusa' }), quantity: 1, detail: 'opcional' },
    ])
    expect(notes).toEqual([])
  })

  it('S6: un objeto que Torre ocultó se queda como nota', () => {
    const { items, notes } = rewardsOf({ rewardNotes: '1 x Bronceador.' })
    expect(items.map(({ item: found }) => found.name)).not.toContain('Bronceador')
    expect(notes).toEqual(['1 x Bronceador'])
  })

  it('S6: un objeto que ya es recompensa no suma otra fila, y la cantidad de la nota gana', () => {
    const { items, notes } = rewardsOf({ rewardNotes: '5 x Pico de tofu.' })
    expect(items.filter(({ item: found }) => found.name === 'Pico de tofu')).toEqual([
      { item: { name: 'Pico de tofu' }, quantity: 5 },
    ])
    expect(notes).toEqual([])
    // Sin cantidad en la nota, la de la fila se queda.
    expect(
      rewardsOf({ rewardNotes: 'Pico de tofu.' }).items.filter(
        ({ item: found }) => found.name === 'Pico de tofu',
      ),
    ).toEqual([{ item: { name: 'Pico de tofu' }, quantity: 2 }])
  })

  it('S6: el paréntesis de la nota no se pierde cuando el objeto ya es recompensa', () => {
    const { items, notes } = rewardsOf({ rewardNotes: '5 x Pico de tofu (solo si eres nivel 50).' })
    expect(items.filter(({ item: found }) => found.name === 'Pico de tofu')).toEqual([
      { item: { name: 'Pico de tofu' }, quantity: 5, detail: 'solo si eres nivel 50' },
    ])
    expect(notes).toEqual([])
  })

  it('S6: dos notas del mismo objeto que no coinciden: la primera es la fila y la segunda sigue como nota', () => {
    const { items, notes } = rewardsOf({
      rewardNotes: '1 x Toalla de playa.\n3 x Toalla de playa (nivel 100).',
    })
    expect(items.filter(({ item: found }) => found.name === 'Toalla de playa')).toEqual([
      { item: expect.objectContaining({ name: 'Toalla de playa' }), quantity: 1 },
    ])
    expect(notes).toEqual(['3 x Toalla de playa (nivel 100)'])
    // La misma nota dos veces no deja nada como texto.
    expect(rewardsOf({ rewardNotes: '1 x Toalla de playa.\n1 x Toalla de playa.' }).notes).toEqual(
      [],
    )
  })

  it('S6: las Recompensas en texto, cuando no hay nada más, también salen como objetos', () => {
    // Una guía sin recompensas en campos ni de DofusDB.
    const bare: GuideDoc = {
      ...withSummary({ rewards: '1 x Toalla de playa.\n24 316 XP.' }),
      quest: null,
    }
    const { rewards } = {
      rewards: questHeaderProps(bare, [], null, null, new Map(), noteItems).rewards,
    }
    expect(rewards.items).toEqual([
      { item: expect.objectContaining({ name: 'Toalla de playa' }), quantity: 1 },
    ])
    expect(rewards.notes).toEqual(['24 316 XP'])
  })

  it('S6: con tramos de nivel, el objeto de la nota va en la bolsa y los tramos siguen', () => {
    const tiers = [
      { levelMin: 1, levelMax: 99, items: [{ item: item(1, 'Cupón chocolate'), quantity: 1 }] },
      { levelMin: 100, levelMax: 200, items: [{ item: item(3, 'Cupón praliné'), quantity: 3 }] },
    ]
    const rewards = rewardsOf({ rewardLevels: tiers, rewardNotes: '1 x Toalla de playa.' })
    expect(rewards.levels).toHaveLength(2)
    expect(rewards.items).toEqual([
      { item: expect.objectContaining({ name: 'Toalla de playa' }), quantity: 1 },
    ])
    expect(rewards.notes).toEqual([])
  })

  it('S6: guideNoteNames incluye los nombres de las notas de Recompensas para buscarlos en el catálogo', () => {
    const names = guideNoteNames(
      withSummary({
        needs: { notes: '1 x Pico de tofu.' },
        rewardNotes: '1 x Toalla de playa.\nVarita pitusa (opcional).\nUn emote.',
        rewards: '2 x Globiluz obscuranti.',
      }),
    )
    expect(names).toEqual(
      expect.arrayContaining([
        'Pico de tofu',
        'Toalla de playa',
        'Varita pitusa (opcional)',
        'Varita pitusa',
        'Un emote',
        'Globiluz obscuranti',
      ]),
    )
  })

  describe('enlaces de los objetos', () => {
    const titles = titleLinks({
      guides: [['Seis pies bajo tierra', 'seis-pies-bajo-tierra', null, 20]],
      content: [
        ['dofus', 'Dofus Esmeralda', '/dofus-esmeralda', null],
        ['dofus', 'Pico de tofu', '/pico-de-tofu', null],
      ],
    })
    const esmeralda: GuideDoc = {
      ...guide,
      summary: {
        ...guide.summary,
        rewardItems: [{ item: item(737, 'Dofus Esmeralda'), quantity: 1 }],
      },
    }

    it('S6: un objeto de recompensa cuyo nombre es el título de una página enlaza a ella', () => {
      const { items } = questHeaderProps(
        esmeralda,
        [],
        null,
        null,
        new Map(),
        noteItems,
        titles,
      ).rewards
      expect(items).toEqual([
        { item: { name: 'Dofus Esmeralda' }, quantity: 1, href: '/dofus-esmeralda' },
      ])
    })

    it('S6: los objetos de DofusDB y los de una nota enlazan igual, y el de un tramo también', () => {
      const own = withSummary({
        rewardNotes: '1 x Pico de tofu.',
        rewardLevels: [
          {
            levelMin: 1,
            levelMax: 99,
            items: [{ item: item(737, 'Dofus Esmeralda'), quantity: 1 }],
          },
          { levelMin: 100, levelMax: 200, items: [] },
        ],
      })
      const { items, levels } = questHeaderProps(
        own,
        [],
        null,
        null,
        new Map(),
        noteItems,
        titles,
      ).rewards
      expect(items).toEqual([
        { item: { name: 'Pico de tofu' }, quantity: 1, href: '/pico-de-tofu' },
      ])
      expect(levels?.[0]?.items).toEqual([
        { item: { name: 'Dofus Esmeralda' }, quantity: 1, href: '/dofus-esmeralda' },
      ])
    })

    it('S6: nunca enlaza a la propia página', () => {
      const own: GuideDoc = {
        ...guide,
        slug: 'dofus-esmeralda',
        summary: {
          ...guide.summary,
          rewardItems: [{ item: item(737, 'Dofus Esmeralda'), quantity: 1 }],
        },
      }
      const { items } = questHeaderProps(own, [], null, null, new Map(), noteItems, titles).rewards
      expect(items).toEqual([{ item: { name: 'Dofus Esmeralda' }, quantity: 1 }])
    })

    it('un objeto que no es el título entero de una página no enlaza', () => {
      const other = titleLinks({
        guides: [['Pico de tofu dorado', 'pico-de-tofu-dorado', null, 20]],
      })
      const { items } = questHeaderProps(guide, [], null, null, new Map(), noteItems, other).rewards
      expect(items.every((row) => !('href' in row))).toBe(true)
    })
  })
})
