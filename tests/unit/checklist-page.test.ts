import { describe, expect, it } from 'vitest'

import {
  checklistRoute,
  checklistView,
  stepSections,
  objectiveText,
  stopQuestIds,
  type ChecklistData,
} from '@/lib/checklists/page'
import type { SearchIndex } from '@/lib/search/guide-index'
import { titleLinks } from '@/lib/site/title-links'
import type { Checklist, Media } from '@/payload-types'

// Lo que pinta la página de una checklist sale de la checklist guardada y de lo que enlaza:
// sus misiones con su guía publicada, sus logros con su página y la guía de su Dofus.

const media = (id: number, name: string, alt = ''): Media =>
  ({
    id,
    alt,
    url: `/media/${name}.png`,
    filename: `${name}.png`,
    width: 128,
    height: 128,
    sizes: {},
  }) as unknown as Media

const quest = (id: number, name: string, levelMin: number | null = 100) => ({
  id,
  dofusId: id + 1000,
  name,
  levelMin,
})

const item = (id: number, name: string) => ({
  id,
  dofusId: id + 5000,
  name,
  image: media(id, `item-${id}`),
})

type Step = NonNullable<Checklist['steps']>[number]
// Las relaciones van pobladas con lo que lee la página, no con el documento entero.
const step = (stepId: string, overrides: Record<string, unknown> = {}): Step =>
  ({
    stepId,
    legacyNumber: null,
    segments: [{ kind: 'plain', text: `Texto del paso ${stepId}.` }],
    achievements: [],
    quests: [],
    needs: [],
    bosses: [],
    figure: {},
    ...overrides,
  }) as unknown as Step

const data = (
  steps: Step[],
  overrides: Partial<Checklist> = {},
  linked: Partial<Omit<ChecklistData, 'checklist'>> = {},
): ChecklistData => ({
  torreLevels: {},
  questGraph: {},
  checklists: [],
  checklist: {
    id: 7,
    name: 'Dofus Nebuloso',
    slug: 'checklist-nebuloso',
    state: 'published',
    order: 3,
    description: 'Anutropía, Sramvil y Xelorium.',
    dofusGuide: {
      id: 21,
      name: 'Dofus Nebuloso',
      slug: 'dofus-nebuloso',
      state: 'published',
      color: '#8f7ae0',
      dofus: { id: 1, name: 'Dofus Nebuloso', image: media(1, 'egg') },
    },
    prerequisites: {
      intro: 'Nivel recomendado: 180.',
      groups: [
        { title: 'Logros previos', rows: [{ key: 'l1', text: 'Más de 3 000 puntos de logro' }] },
        { title: 'Oficios', rows: [{ key: 'o1', text: 'Cualquier oficio nivel 200' }] },
      ],
    },
    steps,
    legacy: {
      prefix: 'nebuloso:',
      classicKeys: { v4: 'dofus_nebuloso_clean_v1' },
      guideVersion: 1,
    },
    updatedAt: '2026-11-13T10:00:00.000Z',
    createdAt: '',
    ...overrides,
  } as unknown as Checklist,
  questGuides: {},
  achievementPages: {},
  mentions: {},
  stopQuests: {},
  names: { npc: {}, item: {}, monster: {} },
  siteUrl: 'https://torrentearcano.com',
  ...linked,
})

describe('checklistView: la cabecera', () => {
  it('titula con el nombre, pinta el huevo y el color de la guía del Dofus y enlaza la guía en las migas', () => {
    const view = checklistView(data([step('a')]))

    expect(view.title).toBe('Checklist del Dofus Nebuloso')
    expect(view.description).toBe('Anutropía, Sramvil y Xelorium.')
    expect(view.egg?.src).toBe('/media/egg.png')
    expect(view.color).toBe('#8f7ae0')
    expect(view.breadcrumb.parents).toEqual([
      { name: 'Guías de Dofus', href: '/guias-dofus' },
      { name: 'Dofus Nebuloso', href: '/dofus-nebuloso' },
    ])
  })

  it('un nombre que ya dice «Checklist» es el título tal cual, sin «Checklist del» delante', () => {
    const name = 'Checklist de progresión: del nivel 1 al 200 con todos los dofus'
    const view = checklistView(data([step('a')], { name }))

    expect(view.title).toBe(name)
  })

  it('sin guía del Dofus publicada, las migas solo llevan el índice y no hay huevo ni color', () => {
    const view = checklistView(data([step('a')], { dofusGuide: null }))

    expect(view.egg).toBeUndefined()
    expect(view.color).toBeUndefined()
    expect(view.breadcrumb.parents).toEqual([{ name: 'Guías de Dofus', href: '/guias-dofus' }])
  })

  it('sin guía del Dofus (el rush), el color es el de su tarjeta', () => {
    const view = checklistView(
      data([step('a')], { dofusGuide: null, card: { color: '#e3c565' } } as never),
    )

    expect(view.color).toBe('#e3c565')
  })

  it('con guía del Dofus, su color gana al de la tarjeta, como hasta ahora', () => {
    const view = checklistView(data([step('a')], { card: { color: '#e3c565' } } as never))

    expect(view.color).toBe('#8f7ae0')
  })
})

describe('checklistView: el texto de cada paso', () => {
  it('copia los tramos tal cual, en su orden, con su clase', () => {
    const steps = [
      step('a'),
      step('b', {
        segments: [
          { kind: 'plain', text: 'Logro "El rey y yo", misión 6.' },
          {
            kind: 'stop',
            text: 'Avanza hasta la mazmorra del Rey Nidas.',
            quest: 5,
            stopObjective: 1,
          },
          { kind: 'resolve', text: 'Pasa la mazmorra y completa las etapas 8 y 9.', closes: ['a'] },
        ],
      }),
    ]
    const [, second] = checklistView(data(steps)).steps

    expect(second.segments.map((segment) => [segment.kind, segment.parts.join('')])).toEqual([
      ['plain', 'Logro "El rey y yo", misión 6.'],
      ['stop', 'Avanza hasta la mazmorra del Rey Nidas.'],
      ['resolve', 'Pasa la mazmorra y completa las etapas 8 y 9.'],
    ])
    expect(second.hasStop).toBe(true)
    expect(second.hasResolve).toBe(true)
  })

  it('enlaza el nombre del logro citado en el texto con su página publicada, sin cambiar una letra', () => {
    const steps = [
      step('a', {
        segments: [{ kind: 'plain', text: 'Logro "De un mundo a otro". Completo.' }],
        achievements: [
          {
            achievement: { id: 211, name: 'De un mundo a otro', icon: media(9, 'logro') },
            mode: 'all',
          },
        ],
      }),
    ]
    const view = checklistView(data(steps, {}, { achievementPages: { 211: 'de-un-mundo-a-otro' } }))
    const [segment] = view.steps[0].segments

    expect(segment.parts).toEqual([
      'Logro ',
      {
        text: 'De un mundo a otro',
        href: '/de-un-mundo-a-otro',
        kind: 'achievement',
        said: true,
        open: '"',
        close: '"',
      },
      '. Completo.',
    ])
  })

  it('también enlaza el logro citado entre comillas latinas y nombra el paso por él', () => {
    const steps = [
      step('a', {
        segments: [
          { kind: 'plain', text: 'Logro «Al partir» con Ternauta Unin. Luego «Otra cosa».' },
        ],
        achievements: [{ achievement: { id: 212, name: 'Al partir' }, mode: 'all' }],
      }),
    ]
    const view = checklistView(data(steps, {}, { achievementPages: { 212: 'al-partir' } }))

    expect(view.steps[0].label).toBe('Al partir')
    expect(view.steps[0].segments[0].parts).toEqual([
      'Logro ',
      {
        text: 'Al partir',
        href: '/al-partir',
        kind: 'achievement',
        said: true,
        open: '«',
        close: '»',
      },
      ' con Ternauta Unin. Luego «Otra cosa».',
    ])
  })

  it('enlaza cada logro citado en el orden del texto, aunque el que va antes sea el segundo de la lista', () => {
    const steps = [
      step('a', {
        segments: [{ kind: 'plain', text: 'Logro "B" y luego Logro "A".' }],
        achievements: [
          { achievement: { id: 1, name: 'A' }, mode: 'all' },
          { achievement: { id: 2, name: 'B' }, mode: 'all' },
        ],
      }),
    ]
    const view = checklistView(
      data(steps, {}, { achievementPages: { 1: 'logro-a', 2: 'logro-b' } }),
    )

    expect(view.steps[0].segments[0].parts).toEqual([
      'Logro ',
      { text: 'B', href: '/logro-b', kind: 'achievement', said: true, open: '"', close: '"' },
      ' y luego Logro ',
      { text: 'A', href: '/logro-a', kind: 'achievement', said: true, open: '"', close: '"' },
      '.',
    ])
  })

  it('marca cada misión y cada logro citados con su tipo y enlaza su página si la tiene, en cualquier tramo', () => {
    const steps = [
      step('a', {
        segments: [
          {
            kind: 'plain',
            text: 'Termina «Fantasmas contra fantasmas» de «Destino Aventura». Luego «Otra cosa».',
          },
          { kind: 'note', text: 'Si no, vuelve más tarde: la pide «Verde esmeralda».' },
        ],
      }),
    ]
    const view = checklistView(
      data(
        steps,
        {},
        {
          mentions: {
            'Fantasmas contra fantasmas': { quest: 'fantasmas-contra-fantasmas' },
            'Destino Aventura': { achievement: 'destino-aventura' },
            'Verde esmeralda': { quest: null },
          },
        },
      ),
    )

    expect(view.steps[0].segments.map((segment) => segment.parts)).toEqual([
      [
        'Termina ',
        {
          text: 'Fantasmas contra fantasmas',
          href: '/fantasmas-contra-fantasmas',
          kind: 'quest',
          open: '«',
          close: '»',
        },
        ' de ',
        {
          text: 'Destino Aventura',
          href: '/destino-aventura',
          kind: 'achievement',
          open: '«',
          close: '»',
        },
        '. Luego «Otra cosa».',
      ],
      [
        'Si no, vuelve más tarde: la pide ',
        { text: 'Verde esmeralda', kind: 'quest', open: '«', close: '»' },
        '.',
      ],
    ])
  })

  it('un nombre que es misión y logro es logro solo si el texto lo dice, también en su lista', () => {
    const both = { quest: 'guia-x', achievement: 'logro-x' }
    const steps = [
      step('a', {
        segments: [{ kind: 'plain', text: 'Haz «X». Logros «Y» y «X».' }],
      }),
    ]
    const view = checklistView(
      data(steps, {}, { mentions: { X: both, Y: { quest: null, achievement: 'logro-y' } } }),
    )

    expect(
      view.steps[0].segments[0].parts.flatMap((part) =>
        typeof part === 'string' ? [] : [[part.text, part.kind, part.href, part.said ?? false]],
      ),
    ).toEqual([
      ['X', 'quest', '/guia-x', false],
      ['Y', 'achievement', '/logro-y', true],
      ['X', 'achievement', '/logro-x', true],
    ])
  })

  it('el texto que ya dice «misión» delante del nombre también lo nombra', () => {
    const view = checklistView(
      data(
        [step('a', { segments: [{ kind: 'plain', text: 'Haz la misión «X».' }] })],
        {},
        {
          mentions: { X: { quest: null } },
        },
      ),
    )
    expect(view.steps[0].segments[0].parts[1]).toEqual({
      text: 'X',
      kind: 'quest',
      said: true,
      open: '«',
      close: '»',
    })
  })

  it('un tramo con su guía de misión enlaza el nombre de la misión, después de «Misión:»', () => {
    const guide = { id: 535, slug: 'hablar-con-el-dios-anutrof' }
    const view = checklistView(
      data([
        step('a', {
          segments: [
            { kind: 'plain', text: 'Misión: Hablar con el dios Anutrof.', guide },
            { kind: 'must', text: 'Habla con el dios Sram', guide: { id: 536, slug: 'sram' } },
          ],
        }),
      ]),
    )

    expect(view.steps[0].segments.map((segment) => segment.parts)).toEqual([
      [
        'Misión: ',
        {
          text: 'Hablar con el dios Anutrof',
          kind: 'quest',
          href: '/hablar-con-el-dios-anutrof',
          said: true,
          open: '',
          close: '',
        },
        '.',
      ],
      [{ text: 'Habla con el dios Sram', kind: 'quest', href: '/sram', open: '', close: '' }],
    ])
  })

  it('un tramo con guía sin nombre tras «Misión:» queda como texto, y su guía gana a las citas', () => {
    const guide = { id: 535, slug: 'dios' }
    const view = checklistView(
      data(
        [
          step('a', {
            segments: [
              { kind: 'plain', text: 'Misión:', guide },
              { kind: 'plain', text: '«X»', guide },
            ],
          }),
        ],
        {},
        { mentions: { X: { quest: 'x' } } },
      ),
    )

    expect(view.steps[0].segments.map((segment) => segment.parts)).toEqual([
      ['Misión:'],
      [{ text: '«X»', kind: 'quest', href: '/dios', open: '', close: '' }],
    ])
  })

  it('un tramo cuya guía no se puede leer (sin publicar) queda como texto', () => {
    const view = checklistView(
      data([
        step('a', {
          segments: [{ kind: 'plain', text: 'Misión: Hablar con el dios Xelor.', guide: 537 }],
        }),
      ]),
    )

    expect(view.steps[0].segments[0].parts).toEqual(['Misión: Hablar con el dios Xelor.'])
  })

  it('los avisos de la guía (nota, consejo, «hay que hacerlo», «incluye») van en su tramo', () => {
    const [view] = checklistView(
      data([
        step('a', {
          segments: ['plain', 'note', 'tip', 'must', 'includes'].map((kind) => ({
            kind,
            text: `Tramo ${kind}.`,
          })),
        }),
      ]),
    ).steps
    expect(view.segments.map((segment) => [segment.kind, segment.parts])).toEqual([
      ['plain', ['Tramo plain.']],
      ['note', ['Tramo note.']],
      ['tip', ['Tramo tip.']],
      ['must', ['Tramo must.']],
      ['includes', ['Tramo includes.']],
    ])
  })

  it('un paso sin verde también cierra pasos, y dice qué pasos avanza y dónde se retoma', () => {
    const view = checklistView(
      data([step('a'), step('b'), step('c', { closes: ['b'], updates: ['a'] })]),
    )
    expect(view.steps.map((s) => [s.n, s.closes, s.closedBy, s.updates, s.resumedIn])).toEqual([
      [1, [], null, [], [3]],
      [2, [], 3, [], []],
      [3, [2], null, [1], []],
    ])
  })

  it('numera los pasos en el orden de Torre y dice qué pasos cierra cada uno y dónde se cierra', () => {
    const steps = [
      step('a'),
      step('b', { segments: [{ kind: 'stop', text: 'Para aquí.', quest: 5, stopObjective: 0 }] }),
      step('c', { segments: [{ kind: 'resolve', text: 'Se termina la etapa 2.', closes: ['b'] }] }),
    ]
    const view = checklistView(data(steps))

    expect(view.steps.map((s) => [s.n, s.closes, s.closedBy])).toEqual([
      [1, [], null],
      [2, [], 3],
      [3, [2], null],
    ])
  })

  it('lleva la zona del paso si Torre la puso', () => {
    const view = checklistView(data([step('a', { zone: 'Anutropía' }), step('b')]))

    expect(view.steps[0].zone).toBe('Anutropía')
    expect(view.steps[1]).not.toHaveProperty('zone')
  })

  it('sin tramos, los pasos no llevan ninguno y van todos en un solo grupo', () => {
    const view = checklistView(data([step('a'), step('b')]))

    expect(view.steps[0]).not.toHaveProperty('section')
    expect(stepSections(view.steps)).toEqual([{ section: null, steps: view.steps }])
  })

  it('el paso que abre un tramo lleva su título y su entrada; los siguientes van en él', () => {
    const steps = [
      step('a'),
      step('b', { section: { title: ' Nivel 1 a 20 · Incarnam ', intro: null } }),
      step('c'),
      step('d', { section: { title: 'Nivel 200', intro: 'Cada jefe se pasa una vez.' } }),
      // Un título vacío no abre tramo.
      step('e', { section: { title: '  ', intro: 'Sin título no cuenta.' } }),
    ]
    const view = checklistView(data(steps))

    expect(view.steps[1].section).toEqual({ title: 'Nivel 1 a 20 · Incarnam' })
    expect(view.steps[3].section).toEqual({
      title: 'Nivel 200',
      intro: 'Cada jefe se pasa una vez.',
    })
    expect(view.steps[4]).not.toHaveProperty('section')
    expect(
      stepSections(view.steps).map((group) => [
        group.section?.title ?? null,
        group.steps.map((s) => s.n),
      ]),
    ).toEqual([
      [null, [1]],
      ['Nivel 1 a 20 · Incarnam', [2, 3]],
      ['Nivel 200', [4, 5]],
    ])
    // La numeración y el recuento siguen siendo de toda la checklist.
    expect(view.steps.map((s) => s.n)).toEqual([1, 2, 3, 4, 5])
  })

  it('el buscador encuentra los pasos de un tramo por su título', () => {
    const steps = [step('a'), step('b', { section: { title: 'Nivel 50 · Sufokia' } }), step('c')]
    const view = checklistView(data(steps))

    expect(view.steps[0].search).not.toContain('sufokia')
    expect(view.steps[1].search).toContain('nivel 50 · sufokia')
    expect(view.steps[2].search).toContain('nivel 50 · sufokia')
  })

  it('el buscador encuentra el paso de una misión por su nombre, sin tildes', () => {
    const steps = [
      step('a'),
      step('b', {
        quests: [
          { quest: quest(1, 'Toda posesión desposee'), kind: 'mandatory' },
          { quest: quest(2, 'Nombre del juego'), kind: 'optional', label: 'Como la llama Torre' },
        ],
      }),
    ]
    const view = checklistView(data(steps))

    expect(view.steps[0].search).not.toContain('toda posesion desposee')
    expect(view.steps[1].search).toContain('toda posesion desposee')
    // Una fila con otro nombre se encuentra por los dos.
    expect(view.steps[1].search).toContain('como la llama torre')
    expect(view.steps[1].search).toContain('nombre del juego')
  })

  it('nombra cada paso por el logro que cita o, si no cita ninguno, por su primera frase', () => {
    const steps = [
      step('a', {
        segments: [
          { kind: 'plain', text: 'Empezamos Anutropía. Logro "Favores encadenados". Completo.' },
        ],
      }),
      step('b', {
        segments: [
          { kind: 'plain', text: 'Misión: Hablar con el dios Anutrof. Está en su templo.' },
        ],
      }),
    ]
    const view = checklistView(data(steps))

    expect(view.steps.map((s) => s.label)).toEqual([
      'Favores encadenados',
      'Misión: Hablar con el dios Anutrof',
    ])
  })

  it('el título que escribe Torre gana al que sale del texto, y el texto no cambia', () => {
    const segments = [{ kind: 'plain', text: 'Logro "Favores encadenados". Completo.' }]
    const steps = [
      step('a', { title: '  La cueva del Trankitronko ', segments }),
      step('b', { title: '   ', segments }),
    ]
    const view = checklistView(data(steps))

    expect(view.steps.map((s) => s.label)).toEqual([
      'La cueva del Trankitronko',
      'Favores encadenados',
    ])
    expect(view.steps[0].segments).toEqual(view.steps[1].segments)
    // El buscador de la lista lo encuentra por su título.
    expect(view.steps[0].search).toContain('la cueva del trankitronko')
  })
})

describe('checklistView: las misiones', () => {
  it('enlaza la guía publicada de cada misión y lleva su nivel, su tipo y su nota', () => {
    const steps = [
      step('a', {
        quests: [
          { quest: quest(1, 'El barbero de Anutropía', 200), kind: 'mandatory' },
          { quest: quest(2, 'Una opcional', null), kind: 'optional', note: 'Si te apetece' },
        ],
      }),
    ]
    const view = checklistView(data(steps, {}, { questGuides: { 1: 'el-barbero-de-anutropia' } }))

    expect(view.steps[0].quests).toEqual([
      expect.objectContaining({
        dofusId: 1001,
        name: 'El barbero de Anutropía',
        href: '/el-barbero-de-anutropia',
        level: 200,
        kind: 'mandatory',
      }),
      expect.objectContaining({ dofusId: 1002, kind: 'optional', note: 'Si te apetece' }),
    ])
    expect(view.steps[0].quests[1]).not.toHaveProperty('href')
    expect(view.steps[0].quests[1]).not.toHaveProperty('level')
  })

  describe('una fila genérica («Misión de clase»)', () => {
    const titles = titleLinks({
      guides: [['Misión de clase', 'mision-de-clase', null, 20]],
      achievements: [['Consejo de clase', 'consejo-de-clase', 'Astrub', 10]],
    } as SearchIndex)
    const rowOf = (label: string | null, linked: Partial<Omit<ChecklistData, 'checklist'>>) =>
      checklistView(
        data(
          [
            step('a', {
              quests: [
                {
                  quest: quest(1, 'El legado de Yopuka', 20),
                  kind: 'mandatory',
                  label,
                  alternatives: [quest(2, 'El legado de Ocra', 20)],
                },
              ],
            }),
          ],
          {},
          linked,
        ),
      ).steps[0].quests[0]

    it('enlaza la guía de misión que se llama como ella', () => {
      expect(rowOf('Misión de clase', { titles })).toMatchObject({
        name: 'Misión de clase',
        href: '/mision-de-clase',
        anyOf: 2,
      })
    })

    it('sin una guía de misión con su nombre va sin enlace, tampoco el de su primera misión', () => {
      const questGuides = { 1: 'el-legado-de-yopuka' }
      expect(rowOf('Recolección', { titles, questGuides })).not.toHaveProperty('href')
      expect(rowOf(null, { titles, questGuides })).not.toHaveProperty('href')
      // Un logro que se llama igual no es la guía de la misión.
      expect(rowOf('Consejo de clase', { titles, questGuides })).not.toHaveProperty('href')
    })
  })

  it('en la misión donde para, enseña sus objetivos con la línea roja de Torre en el objetivo de parada', () => {
    const steps = [
      step('a', {
        segments: [
          { kind: 'plain', text: 'Logro "El alegre retirado".' },
          {
            kind: 'stop',
            text: 'Avanza hasta que te pida entregar muestras.',
            quest: 5,
            stopObjective: 1,
          },
        ],
        quests: [{ quest: quest(5, 'Sangre fría'), kind: 'mandatory' }],
      }),
    ]
    const stopQuests = {
      5: {
        stages: [
          {
            dofusId: 1,
            objectives: [{ dofusId: 11, kind: 'npc' as const, text: 'Ve a ver a {npc,264}' }],
          },
          {
            dofusId: 2,
            objectives: [
              { dofusId: 12, kind: 'bring' as const, text: 'Entrégale a Wello: 3 x Muestra' },
              { dofusId: 13, kind: 'fight' as const, text: 'Vence a 1 x Rey Nidas' },
            ],
          },
        ],
      },
    }
    const names = { npc: { 264: 'Wello' }, item: {}, monster: {} }
    const [row] = checklistView(data(steps, {}, { stopQuests, names })).steps[0].quests

    expect(row.route).toEqual({
      objectives: [
        { kind: 'npc', text: 'Ve a ver a Wello' },
        { kind: 'bring', text: 'Entrégale a Wello: 3 x Muestra' },
        { kind: 'fight', text: 'Vence a 1 x Rey Nidas' },
      ],
      lines: [{ at: 1, kind: 'stop', text: 'Avanza hasta que te pida entregar muestras.' }],
    })
  })

  it('si el paso también resuelve, la línea es la verde con su texto', () => {
    const steps = [
      step('a', {
        segments: [
          { kind: 'stop', text: 'Avanza hasta la mazmorra.', quest: 5, stopObjective: 0 },
          { kind: 'resolve', text: 'Pasa la mazmorra.', closes: [] },
        ],
        quests: [{ quest: quest(5, 'Sangre fría'), kind: 'mandatory' }],
      }),
    ]
    const stopQuests = {
      5: {
        stages: [
          { dofusId: 1, objectives: [{ dofusId: 11, kind: 'free' as const, text: 'Algo' }] },
        ],
      },
    }
    const [row] = checklistView(data(steps, {}, { stopQuests })).steps[0].quests

    expect(row.route?.lines).toEqual([{ at: 0, kind: 'resolve', text: 'Pasa la mazmorra.' }])
  })

  /** Dos misiones con tres objetivos cada una, para las paradas del Silvestre. */
  const twoQuests = {
    5: { stages: [{ dofusId: 1, objectives: ['a', 'b', 'c'].map(objective) }] },
    6: { stages: [{ dofusId: 2, objectives: ['d', 'e', 'f'].map(objective) }] },
  }
  function objective(text: string, index: number) {
    return { dofusId: 100 + index, kind: 'free' as const, text }
  }
  const questsOf = (steps: Step[], index = 0) =>
    checklistView(data(steps, {}, { stopQuests: twoQuests })).steps[index].quests
  const rows = [
    { quest: quest(5, 'Pesca'), kind: 'mandatory' },
    { quest: quest(6, 'Bendición'), kind: 'mandatory' },
  ]

  it('un rojo con «más paradas» pinta una línea en cada misión, en su objetivo', () => {
    const steps = [
      step('a', {
        segments: [
          {
            kind: 'stop',
            text: '(Hasta tener que luchar)',
            quest: 5,
            stopObjective: 1,
            more: [
              { quest: 6, stopObjective: 2 },
              { quest: 5, stopObjective: 2 },
            ],
          },
        ],
        quests: rows,
      }),
    ]
    const [pesca, bendicion] = questsOf(steps)
    expect(pesca.route?.lines).toEqual([
      { at: 1, kind: 'stop', text: '(Hasta tener que luchar)' },
      { at: 2, kind: 'stop', text: '(Hasta tener que luchar)' },
    ])
    expect(bendicion.route?.lines).toEqual([
      { at: 2, kind: 'stop', text: '(Hasta tener que luchar)' },
    ])
  })

  it('con verde, cada parada lleva su parte; la que termina un paso posterior sigue en rojo', () => {
    const steps = [
      step('a', {
        segments: [
          {
            kind: 'stop',
            text: 'Hasta luchar.',
            quest: 5,
            stopObjective: 0,
            resumeLine: 'Se hacen las peleas.',
            more: [{ quest: 6, stopObjective: 1, later: true, line: 'Hasta la bendición.' }],
          },
          { kind: 'resolve', text: 'Se pasa la mazmorra.', closes: [] },
        ],
        quests: rows,
      }),
    ]
    const [pesca, bendicion] = questsOf(steps)
    expect(pesca.route?.lines).toEqual([{ at: 0, kind: 'resolve', text: 'Se hacen las peleas.' }])
    expect(bendicion.route?.lines).toEqual([{ at: 1, kind: 'stop', text: 'Hasta la bendición.' }])
  })

  it('el verde que deja una parada: el rojo de antes se retoma y el de después para', () => {
    const steps = [
      step('a', {
        segments: [
          { kind: 'stop', text: 'Hasta los monstruos.', quest: 5, stopObjective: 0 },
          { kind: 'resolve', text: 'Se matan los monstruos', closes: [] },
          { kind: 'stop', text: 'hasta tener que pasar Kodámade.', quest: 6, stopObjective: 2 },
        ],
        quests: rows,
      }),
      step('b', {
        segments: [{ kind: 'resolve', text: 'Se pasa Kodámade.', closes: ['a'] }],
      }),
    ]
    const [pesca, bendicion] = questsOf(steps)
    expect(pesca.route?.lines).toEqual([{ at: 0, kind: 'resolve', text: 'Se matan los monstruos' }])
    expect(bendicion.route?.lines).toEqual([
      { at: 2, kind: 'stop', text: 'hasta tener que pasar Kodámade.' },
    ])
  })

  it('con verde pero cerrado por otro paso, el rojo vuelve a ser dónde parar', () => {
    const steps = [
      step('a', {
        segments: [
          { kind: 'stop', text: 'Hasta la run de sueños.', quest: 5, stopObjective: 1 },
          { kind: 'resolve', text: 'Se hace Fraktal.', closes: [] },
        ],
        quests: rows,
      }),
      step('b', { closes: ['a'] }),
    ]
    expect(questsOf(steps)[0].route?.lines).toEqual([
      { at: 1, kind: 'stop', text: 'Hasta la run de sueños.' },
    ])
  })
})

describe('stopQuestIds', () => {
  it('las misiones donde para algún paso, también las de «más paradas», pobladas o no', () => {
    const steps = [
      step('a', {
        segments: [
          { kind: 'stop', text: 'Para.', quest: { id: 5 }, more: [{ quest: 6 }, { quest: null }] },
          { kind: 'stop', text: 'Solo avisa.', quest: null },
          { kind: 'plain', text: 'Nada.' },
        ],
      }),
    ]
    expect(stopQuestIds(steps)).toEqual([5, 6])
  })
})

describe('objectiveText', () => {
  const names = {
    npc: { 2351: 'Wello' },
    item: { 15375: 'Cristal azul' },
    monster: { 3648: 'Rey Nidas' },
  }

  it('quita las marcas de DofusDB y deja el nombre', () => {
    expect(objectiveText('Ve a {map,123::Astrub} y habla con {npc,4::Otomai}')).toBe(
      'Ve a Astrub y habla con Otomai',
    )
    expect(objectiveText(null)).toBe('')
  })

  it('pone el nombre del PNJ, el objeto o el monstruo que DofusDB deja como ID', () => {
    expect(objectiveText('Entrégale a {npc,2351}: 1 x {item,15375}', names)).toBe(
      'Entrégale a Wello: 1 x Cristal azul',
    )
    expect(objectiveText('Vence a 1 x {monster,3648} en un solo combate', names)).toBe(
      'Vence a 1 x Rey Nidas en un solo combate',
    )
  })

  it('si no tiene el nombre, dice qué es en vez de enseñar el ID', () => {
    expect(objectiveText('Ve a ver a {npc,2434}', names)).toBe('Ve a ver a un PNJ')
  })

  it('el mapa sin nombre y la alteración de un ídolo no salen como marcas', () => {
    expect(
      objectiveText(
        'Vence a 1 x {monster,3648} en el mapa {map,218632192} en un solo combate',
        names,
      ),
    ).toBe('Vence a 1 x Rey Nidas en un solo combate')
    expect(
      objectiveText(
        'Vence a 1 x {monster,3648} en un solo combate con la alteración {alteration,242} activa',
        names,
      ),
    ).toBe('Vence a 1 x Rey Nidas en un solo combate con el ídolo de la misión activo')
    expect(objectiveText('Algo {spell,12} raro', names)).toBe('Algo raro')
  })
})

describe('checklistView: Necesitarás', () => {
  const needsStep = step('a', {
    needs: [
      { item: item(10, 'Alma de Kwak'), quantity: 1, category: 'souls', countsInTotal: true },
      { item: null, label: 'Kama', quantity: 1, category: 'resources', countsInTotal: true },
      {
        item: item(11, 'Cuerno'),
        quantity: 2,
        category: 'resources',
        countsInTotal: true,
        note: 'o 30 000 kamas',
      },
      {
        item: null,
        label: 'Captura de almas',
        quantity: 1,
        category: 'resources',
        countsInTotal: false,
        note: 'Hechizo: requisito, no consumible',
      },
    ],
  })

  it('un objeto corregido sale con su nombre de Torre; uno oculto, no', () => {
    const fixed = step('a', {
      needs: [
        {
          item: { ...item(11, 'Cuerno'), correction: { name: 'Cuerno de Torre' } },
          quantity: 2,
          category: 'resources',
          countsInTotal: true,
        },
        {
          item: { ...item(12, 'Oculto'), correction: { hidden: true } },
          quantity: 1,
          category: 'resources',
          countsInTotal: true,
        },
      ],
    })
    const [view] = checklistView(data([fixed])).steps
    expect(view.needs.flatMap((group) => group.rows.map((row) => row.name))).toEqual([
      'Cuerno de Torre',
    ])
  })

  it('agrupa las filas de cada paso por grupo, en el orden de los grupos y luego en el de Torre', () => {
    const [view] = checklistView(data([needsStep])).steps

    expect(view.needs.map((group) => [group.title, group.rows.map((row) => row.name)])).toEqual([
      ['Recursos', ['Kama', 'Cuerno', 'Captura de almas']],
      ['Almas', ['Alma de Kwak']],
    ])
  })

  const silvestreStep = (stepId: string, quantity: number) =>
    step(stepId, {
      needs: [
        {
          item: item(12, 'Pandaburg'),
          quantity,
          alternatives: [{ item: item(13, 'Pandapils'), quantity }],
          category: 'consumables',
          countsInTotal: true,
        },
        {
          item: item(14, 'Sacrificio'),
          quantity: 5,
          group: 'Misión opcional',
          category: 'resources',
          countsInTotal: true,
        },
        {
          item: item(15, 'Piedra de alma'),
          quantity,
          reusable: true,
          category: 'souls',
          countsInTotal: true,
        },
      ],
    })

  it('las alternativas, el apartado y lo que se conserva llevan la clave de la checklist antigua', () => {
    const [view] = checklistView(data([silvestreStep('a', 1)])).steps
    expect(view.needs.map((group) => [group.title, group.rows.map((row) => row.key)])).toEqual([
      ['Recursos · Misión opcional', ['5014@mision opcional']],
      ['Consumibles', ['5012|5013']],
      ['Almas', ['5015']],
    ])
    expect(view.needs[1].rows[0]).toMatchObject({
      name: 'Pandaburg',
      quantity: 1,
      alternatives: [{ name: 'Pandapils', quantity: 1 }],
    })
  })

  it('en los totales, lo que se conserva cuenta la mayor cantidad y las alternativas se suman', () => {
    const view = checklistView(data([silvestreStep('a', 1), silvestreStep('b', 2)]))
    const rows = view.totals.flatMap((group) => group.rows)
    expect(rows.find((row) => row.key === '5015')).toMatchObject({ quantity: 2, steps: [1, 2] })
    expect(rows.find((row) => row.key === '5012|5013')).toMatchObject({
      quantity: 3,
      alternatives: [{ quantity: 3 }],
    })
    expect(rows.find((row) => row.key === '5014@mision opcional')).toMatchObject({ quantity: 10 })
  })

  it('una fila con texto y sin objeto sale como texto, sin copiar ni icono', () => {
    const [view] = checklistView(data([needsStep])).steps
    const rows = view.needs[0].rows

    expect(rows[0]).toEqual({ kind: 'label', key: 'x:kama', name: 'Kama', quantity: 1 })
    expect(rows[2]).toEqual({
      kind: 'label',
      key: 'x:captura de almas',
      name: 'Captura de almas',
      quantity: 1,
      note: 'Hechizo: requisito, no consumible',
    })
    expect(rows[1]).toEqual(
      expect.objectContaining({
        kind: 'item',
        // Lo conseguido se guarda por el ID de DofusDB del objeto
        key: '5011',
        name: 'Cuerno',
        quantity: 2,
        note: 'o 30 000 kamas',
      }),
    )
  })

  it('un mismo objeto o texto es una sola fila en los totales, con la clave de lo conseguido', () => {
    const steps = [
      step('a', {
        needs: [
          { item: item(11, 'Cuerno'), quantity: 1, category: 'resources', countsInTotal: true },
          { item: null, label: 'Kama', quantity: 1, category: 'resources', countsInTotal: true },
        ],
      }),
      step('b', {
        needs: [
          { item: item(11, 'Cuerno'), quantity: 2, category: 'equipment', countsInTotal: true },
          { item: null, label: 'kama', quantity: 3, category: 'resources', countsInTotal: true },
        ],
      }),
    ]
    const rows = checklistView(data(steps)).totals.flatMap((group) => group.rows)
    expect(rows.map((row) => [row.key, row.quantity, row.steps])).toEqual([
      ['5011', 3, [1, 2]],
      ['x:kama', 4, [1, 2]],
    ])
  })

  it('los totales suman cada objeto en todos los pasos y dejan fuera lo que no cuenta', () => {
    const steps = [
      needsStep,
      step('b', {
        needs: [
          { item: item(11, 'Cuerno'), quantity: 3, category: 'resources', countsInTotal: true },
          { item: null, label: 'Kama', quantity: 5, category: 'resources', countsInTotal: true },
        ],
      }),
    ]
    const view = checklistView(data(steps))

    expect(
      view.totals.map((group) => [
        group.title,
        group.rows.map((row) => [row.name, row.quantity, row.steps]),
      ]),
    ).toEqual([
      [
        'Recursos',
        [
          ['Kama', 6, [1, 2]],
          ['Cuerno', 5, [1, 2]],
        ],
      ],
      ['Almas', [['Alma de Kwak', 1, [1]]]],
    ])
    expect(view.totalsCount).toBe(3)
  })

  it('«Tus próximos pasos» de Objetos, sin progreso: los cinco primeros pasos que piden algo', () => {
    const asks = (id: string) =>
      step(id, {
        needs: [
          { item: item(11, 'Cuerno'), quantity: 1, category: 'resources', countsInTotal: true },
        ],
      })
    const steps = [step('a'), ...['b', 'c', 'd', 'e', 'f', 'g'].map(asks)]
    expect(checklistView(data(steps)).soonSteps).toEqual([2, 3, 4, 5, 6])
  })
})

describe('checklistView: madres e hijas', () => {
  it('en la ruta de la madre donde para el paso, una línea dice qué hijas se hacen y dónde', () => {
    const stages = [
      {
        dofusId: 1,
        objectives: ['Uno', 'Dos', 'Tres'].map((text, index) => ({
          dofusId: index + 1,
          kind: 'npc' as const,
          text,
        })),
      },
    ]
    const steps = [
      step('a', {
        segments: [{ kind: 'stop', text: 'Para.', quest: 5, stopObjective: 2 }],
        quests: [
          { quest: quest(5, 'Madre'), kind: 'mandatory' },
          { quest: quest(6, 'Hija'), kind: 'mandatory' },
          { quest: quest(7, 'Otra hija'), kind: 'mandatory' },
        ],
      }),
    ]
    const node = (dofusId: number, startCriterion: string | null, objectives: number[]) => ({
      dofusId,
      levelMin: 100,
      startCriterion,
      objectives,
      prerequisites: [],
    })
    const questGraph = {
      5: node(1005, null, [51, 52, 53]),
      6: node(1006, 'Qa=1005&Qo>51', [1]),
      7: node(1007, 'Qa=1005&Qo>51', [1]),
    }
    const [mother] = checklistView(data(steps, {}, { questGraph, stopQuests: { 5: { stages } } }))
      .steps[0].quests
    expect(mother.route?.kids).toEqual([{ at: 1, names: ['Hija', 'Otra hija'] }])
  })
})

describe('checklistView: el resto del paso', () => {
  it('lleva el icono, el banner, la figura (PNJ o imagen), los jefes y la nota', () => {
    const note = {
      root: { type: 'root', children: [], direction: null, format: '', indent: 0, version: 1 },
    }
    const steps = [
      step('a', {
        icon: media(30, 'icono'),
        banner: media(31, 'mapa'),
        figure: {
          npc: { id: 4, name: 'Wello', renderRight: media(32, 'wello') },
          role: 'Inicia el paso',
        },
        bosses: [{ id: 6, name: 'Rey Nidas', image: media(33, 'nidas') }],
        note,
      }),
      step('b', { figure: { image: media(34, 'anutrof', 'Dios Anutrof'), role: 'Se habla con' } }),
    ]
    const [first, second] = checklistView(data(steps)).steps

    expect(first.icon?.src).toBe('/media/icono.png')
    expect(first.banner?.src).toBe('/media/mapa.png')
    expect(first.figure).toEqual(
      expect.objectContaining({
        name: 'Wello',
        role: 'Inicia el paso',
        image: expect.objectContaining({ src: '/media/wello.png' }),
      }),
    )
    expect(first.bosses).toEqual([expect.objectContaining({ name: 'Rey Nidas' })])
    expect(first.note).toBe(note)
    expect(second.figure).toEqual(
      expect.objectContaining({ name: 'Dios Anutrof', role: 'Se habla con' }),
    )
  })

  it('la corrección de Torre: el PNJ y los jefes corregidos; los ocultos no salen', () => {
    const steps = [
      step('a', {
        figure: {
          npc: {
            id: 4,
            name: 'Wello',
            renderRight: media(32, 'wello'),
            correction: { name: 'Wello el sabio', image: media(36, 'wello-de-torre') },
          },
        },
        bosses: [
          { id: 6, name: 'Rey', image: media(33, 'nidas'), correction: { name: 'Rey Nidas' } },
          { id: 7, name: 'Oculto', image: media(37, 'oculto'), correction: { hidden: true } },
        ],
      }),
      step('b', {
        figure: {
          npc: { id: 5, name: 'Oculto', correction: { hidden: true } },
          role: 'Se habla con',
        },
      }),
    ]
    const [a, b] = checklistView(data(steps)).steps
    expect(a.figure).toEqual(
      expect.objectContaining({
        name: 'Wello el sabio',
        image: expect.objectContaining({ src: '/media/wello-de-torre.png' }),
      }),
    )
    expect(a.bosses).toEqual([expect.objectContaining({ name: 'Rey Nidas' })])
    expect(b.figure).toBeUndefined()
  })

  it('la imagen que subió Torre gana al render del PNJ, y su nombre a todos', () => {
    const steps = [
      // Un PNJ con render y una imagen subida: la de Torre.
      step('a', {
        figure: {
          npc: { id: 4, name: 'Wello', renderRight: media(32, 'wello') },
          image: media(34, 'wello-torre', 'Wello en su casa'),
        },
      }),
      // Un PNJ sin render y una imagen subida: se ve la imagen, con el nombre del PNJ.
      step('b', {
        figure: { npc: { id: 5, name: 'Kerubim', renderRight: null }, image: media(35, 'kerubim') },
      }),
      // El nombre escrito por Torre manda sobre el del PNJ y el texto alternativo.
      step('c', {
        figure: {
          name: 'El viejo Kerubim',
          npc: { id: 5, name: 'Kerubim', renderRight: null },
          image: media(35, 'kerubim', 'Kerubim'),
        },
      }),
      // Solo nombre: sale sin imagen.
      step('d', { figure: { name: 'Un aldeano' } }),
    ]
    const [a, b, c, d] = checklistView(data(steps)).steps

    expect(a.figure).toEqual(
      expect.objectContaining({
        name: 'Wello',
        image: expect.objectContaining({ src: '/media/wello-torre.png' }),
      }),
    )
    expect(b.figure).toEqual(
      expect.objectContaining({
        name: 'Kerubim',
        image: expect.objectContaining({ src: '/media/kerubim.png' }),
      }),
    )
    expect(c.figure?.name).toBe('El viejo Kerubim')
    expect(d.figure).toEqual({ name: 'Un aldeano' })
  })

  it('lleva los avisos de los prerrequisitos y lo que piden, con el prerrequisito que lo gasta', () => {
    const view = checklistView(
      data([step('a')], {
        prerequisites: {
          intro: null,
          groups: [{ title: 'Oficios', rows: [{ key: 'l11', text: 'Ganadería' }] }],
          notes: [{ title: 'Empieza el Dofus Ocre cuanto antes', text: 'Es larga.' }],
          needs: [
            { item: item(10, 'Trigo'), quantity: 50, category: 'resources', prerequisite: 'l11' },
            {
              item: item(11, 'Dragopavo'),
              quantity: 1,
              category: 'equipment',
              group: 'Opcional · Altos vuelos',
            },
          ],
        },
      } as Partial<Checklist>),
    )
    expect(view.prerequisites.notes).toEqual([
      { title: 'Empieza el Dofus Ocre cuanto antes', text: 'Es larga.' },
    ])
    expect(
      view.prerequisites.needs.map((group) => [
        group.title,
        group.rows.map((row) => [row.key, row.quantity, row.prerequisite ?? null]),
      ]),
    ).toEqual([
      ['Recursos', [['5010', 50, 'l11']]],
      ['Equipables · Opcional · Altos vuelos', [['5011@opcional altos vuelos', 1, null]]],
    ])
  })

  it('en Objetos, lo de los prerrequisitos va como el paso 0, con el prerrequisito que lo gasta', () => {
    const view = checklistView(
      data(
        [
          step('a', {
            needs: [{ item: item(10, 'Trigo'), quantity: 2, category: 'resources' }],
          }),
        ],
        {
          prerequisites: {
            groups: [{ title: 'Oficios', rows: [{ key: 'l11', text: 'Campesino' }] }],
            needs: [
              { item: item(10, 'Trigo'), quantity: 50, category: 'resources', prerequisite: 'l11' },
            ],
          },
        } as unknown as Partial<Checklist>,
      ),
    )
    expect(view.totals[0].rows).toEqual([
      expect.objectContaining({ key: '5010', quantity: 52, steps: [0, 1], prerequisites: ['l11'] }),
    ])
    // Sin progreso, «Tus próximos pasos» empieza por los prerrequisitos.
    expect(view.soonSteps).toEqual([0, 1])
  })

  it('lleva los prerrequisitos en sus grupos y cuántos son', () => {
    const view = checklistView(data([step('a')]))

    expect(view.prerequisites.intro).toBe('Nivel recomendado: 180.')
    expect(view.prerequisites.groups.map((group) => group.title)).toEqual([
      'Logros previos',
      'Oficios',
    ])
    expect(view.prerequisites.count).toBe(2)
  })

  it('cada prerrequisito como tarjeta: partido, con su icono y la página que nombra', () => {
    const view = checklistView(
      data(
        [step('a')],
        {
          prerequisites: {
            groups: [
              {
                title: 'Logros previos',
                rows: [
                  { key: 'l1', text: 'Ganadería · General: Logro "Primeriza".' },
                  {
                    key: 'l5',
                    text: 'Isla de Otomaï: Logro "Turbera maldita", misión 1: El guardián. (Opcional pero útil)',
                  },
                ],
              },
              { title: 'Oficios', rows: [{ key: 'o1', text: 'Fabricante y Escultor nivel 10' }] },
            ],
          },
        } as unknown as Partial<Checklist>,
        {
          mentions: {
            Primeriza: { achievement: null },
            'Turbera maldita': { achievement: 'turbera-maldita' },
          },
          achievementIcons: { Primeriza: media(7, 'primeriza') },
        },
      ),
    )

    const [logros, oficios] = view.prerequisites.groups
    expect(logros!.rows[0]).toMatchObject({
      key: 'l1',
      text: 'Ganadería · General: Logro "Primeriza".',
      zone: 'Ganadería · General',
      title: 'Logro "Primeriza"',
      optional: false,
      icon: {
        kind: 'achievement',
        image: expect.objectContaining({ src: '/media/primeriza.png' }),
      },
    })
    expect(logros!.rows[0]).not.toHaveProperty('href')
    expect(logros!.rows[1]).toMatchObject({
      zone: 'Isla de Otomaï',
      detail: 'Útil',
      optional: true,
      icon: { kind: 'quest' },
      href: '/turbera-maldita',
    })
    expect(oficios!.rows[0]).toMatchObject({
      title: 'Fabricante y Escultor',
      detail: 'Nivel 10',
      icon: { kind: 'jobs', jobs: ['fabricante', 'escultor'] },
    })
  })

  it('un logro sin icono en la base lleva el trofeo', () => {
    const view = checklistView(
      data(
        [step('a')],
        {
          prerequisites: {
            groups: [{ title: 'Logros', rows: [{ key: 'l1', text: 'Logro "Primeriza".' }] }],
          },
        } as unknown as Partial<Checklist>,
        { mentions: { Primeriza: { achievement: null } } },
      ),
    )
    expect(view.prerequisites.groups[0]!.rows[0]!.icon).toEqual({ kind: 'achievement' })
  })
})

describe('checklistView: lo que recibe la isla', () => {
  const graph = {
    5: {
      dofusId: 1005,
      levelMin: 100,
      startCriterion: null,
      objectives: [1, 2, 3, 4],
      prerequisites: [],
    },
    6: {
      dofusId: 1006,
      levelMin: 100,
      startCriterion: 'Qa=1005',
      objectives: [9],
      prerequisites: [1005],
    },
  }
  const steps = () => [
    step('a', {
      legacyNumber: 1,
      segments: [{ kind: 'stop', text: 'Para.', quest: 5, stopObjective: 2 }],
      quests: [
        { quest: quest(5, 'Sangre fría'), kind: 'mandatory' },
        { quest: quest(6, 'Otra'), kind: 'take' },
      ],
    }),
    step('b', { legacyNumber: 2, segments: [{ kind: 'resolve', text: 'Fin.', closes: ['a'] }] }),
    step('c', { legacyNumber: 3, segments: [{ kind: 'resolve', text: 'Se resuelve aquí.' }] }),
  ]

  it('solo la estructura y lo que necesita el progreso; de los textos, los nombres de los candados', () => {
    const { island } = checklistView(
      data(
        steps(),
        {},
        {
          questGraph: graph,
          torreLevels: { 5: 80 },
          checklists: [
            { id: 7, name: 'Dofus Nebuloso', legacyId: 'nebuloso' },
            { id: 8, name: 'Dofus de los Hielos', legacyId: null },
          ],
        },
      ),
    )

    expect(island).toEqual({
      checklistId: 7,
      slug: 'checklist-nebuloso',
      version: '2026-11-13T10:00:00.000Z',
      steps: [
        [
          'a',
          1,
          [
            [1005, 'mandatory', 2],
            [1006, 'take'],
          ],
        ],
        ['b', 2, []],
        ['c', 3, []],
      ],
      // También el que se resuelve sin cerrar otro: no deja nada a medias
      closes: [
        ['b', ['a']],
        ['c', []],
      ],
      optionalDoneBy: [],
      prerequisites: ['l1', 'o1'],
      compositeKeys: [],
      anyOf: [],
      completedBy: [],
      legacy: {
        prefix: 'nebuloso:',
        classicKeys: { v4: 'dofus_nebuloso_clean_v1' },
        guideVersion: 1,
      },
      // La 1005 vale su nivel de Torre (80) por la raíz de sus 4 objetivos; la de solo
      // tomarla, 0; los pasos sin misiones, 1
      weights: [
        [160, [160, 0]],
        [1, []],
        [1, []],
      ],
      objectives: { 1005: 4, 1006: 1 },
      prereqs: { 1006: [1005] },
      parents: { 1005: [[0, [1006]]] },
      checklists: { '7': 'Dofus Nebuloso', nebuloso: 'Dofus Nebuloso', '8': 'Dofus de los Hielos' },
      legacyIds: { nebuloso: 7 },
      names: { 1006: 'Otra' },
      items: [],
    })
    expect(JSON.stringify(island)).not.toContain('Sangre fría')
  })

  it('solo lleva lo que cada paso deja a medias: la de un paso posterior, con su marca', () => {
    const { island } = checklistView(
      data([
        step('a', {
          segments: [
            {
              kind: 'stop',
              text: 'Para.',
              quest: 5,
              stopObjective: 0,
              more: [{ quest: 6, stopObjective: 2, later: true }],
            },
            { kind: 'resolve', text: 'Se resuelve.', closes: [] },
          ],
          quests: [
            { quest: quest(5, 'Pesca'), kind: 'mandatory' },
            { quest: quest(6, 'Bendición'), kind: 'mandatory' },
            { quest: quest(7, 'Arma letal'), kind: 'optional', optionalDoneBy: 'b' },
          ],
        }),
        step('b', { closes: ['a'] }),
      ]),
    )
    // Se resuelve en sí mismo, pero lo cierra el b: sus paradas siguen abiertas.
    expect(island.steps[0][2]).toEqual([
      [1005, 'mandatory', 0],
      [1006, 'mandatory', 2, 1],
      [1007, 'optional'],
    ])
    expect(island.closes).toEqual([
      ['a', []],
      ['b', ['a']],
    ])
    expect(island.optionalDoneBy).toEqual([['b', [1007]]])
  })

  it('una fila genérica va con su clave en negativo y todas sus misiones; las que se terminan solas', () => {
    const { island, steps } = checklistView(
      data(
        [
          step('a', {
            quests: [
              {
                quest: quest(5, 'Recolección (agricultor)', 110),
                kind: 'mandatory',
                label: 'Recolección en los campos de hielo',
                alternatives: [quest(6, 'Recolección (alquimista)', 100)],
              },
              { quest: quest(7, 'Bienvenido a Frigost'), kind: 'mandatory' },
            ],
          }),
        ],
        {
          completedBy: [
            { quest: quest(7, 'Bienvenido a Frigost'), by: [quest(8, 'Una'), quest(9, 'Otra')] },
            { quest: quest(10, 'Sin poblar'), by: [quest(8, 'Una'), 9] },
          ],
        } as unknown as Partial<Checklist>,
      ),
    )
    expect(island.steps[0][2]).toEqual([
      [-1005, 'mandatory'],
      [1007, 'mandatory'],
    ])
    expect(island.anyOf).toEqual([[-1005, [1005, 1006]]])
    // Sin todas las que la terminan pobladas, la fila no va: se terminaría antes de tiempo.
    expect(island.completedBy).toEqual([[1007, [1008, 1009]]])
    expect(steps[0].quests[0]).toMatchObject({
      dofusId: -1005,
      name: 'Recolección en los campos de hielo',
      anyOf: 2,
    })
    expect(steps[0].quests[0].href).toBeUndefined()
  })

  it('sin nivel de Torre, el de DofusDB', () => {
    const { island } = checklistView(data(steps(), {}, { questGraph: graph }))
    expect(island.weights[0]).toEqual([200, [200, 0]])
  })
})

// Los pasos cerrados no están en la página (SA-55): lo que el progreso leía de ellos va en los
// datos de la isla.
describe('checklistView: lo que la isla ya no puede leer de los pasos cerrados', () => {
  const node = (dofusId: number, prerequisites: number[] = []) => ({
    dofusId,
    levelMin: 100,
    startCriterion: null,
    objectives: [],
    prerequisites,
  })
  const row = (id: number, extra: object = {}) => ({
    quest: quest(id, `Misión ${id}`),
    kind: 'mandatory',
    ...extra,
  })

  it('el nombre de cada misión que puede dar por hecha a otra, como lo enseña su fila', () => {
    const { island } = checklistView(
      data(
        [
          step('a', { quests: [row(1), row(2)] }),
          step('b', { quests: [row(3, { label: 'La tercera' }), row(4)] }),
        ],
        { completedBy: [{ quest: quest(2, 'Misión 2'), by: [quest(4, 'Misión 4')] }] } as never,
        {
          questGraph: { 1: node(1001), 2: node(1002, [1001]), 3: node(1003), 4: node(1004) },
        },
      ),
    )
    // La 2 pide la 1, la 3 vale por su fila genérica y la 4 termina sola la 2; la 1, por ninguna.
    expect(island.names).toEqual({ 1002: 'Misión 2', 1003: 'Misión 3', 1004: 'Misión 4' })
  })

  it('el nombre de las que impiden desmarcar un paso: las de varios pasos y las de una fila genérica', () => {
    const { island } = checklistView(
      data([
        step('a', { quests: [row(1), row(2)] }),
        step('b', { quests: [row(2), row(3)] }),
        step('c', {
          quests: [row(4, { label: 'Misión de clase', alternatives: [quest(5, 'Misión 5')] })],
        }),
      ]),
    )
    expect(island.names).toEqual({ 1002: 'Misión 2', 1004: 'Misión 4', 1005: 'Misión 5' })
  })

  it('qué pasos piden cada objeto, también los que no cuentan en Objetos', () => {
    const need = (id: number, extra: object = {}) => ({
      item: item(id, `Objeto ${id}`),
      quantity: 1,
      category: 'resource',
      ...extra,
    })
    const { island } = checklistView(
      data(
        [
          step('a', { needs: [need(1), need(2, { countsInTotal: false })] }),
          step('b', { needs: [need(1), need(1, { countsInTotal: false })] }),
          step('c', { needs: [need(1, { countsInTotal: false })] }),
        ],
        {
          prerequisites: {
            groups: [{ title: 'x', rows: [{ key: 'l1', text: 'X' }] }],
            needs: [need(1, { prerequisite: 'l1' })],
          },
        } as never,
      ),
    )
    expect(island.items).toEqual([
      ['5001', [0, 1, 2], ['l1'], [3]],
      ['5002', [], [], [1]],
    ])
  })
})

describe('checklistRoute', () => {
  const doc = (state: 'published' | 'preparing', legacyHref?: string | null) =>
    ({ state, legacyHref }) as Pick<Checklist, 'state' | 'legacyHref'>

  it('una checklist Publicada tiene página', () => {
    expect(checklistRoute(doc('published'), false, 'https://torrentearcano.com')).toEqual({
      kind: 'page',
    })
  })

  it('una En preparación lleva al visitante a la checklist de Squarespace, como el menú', () => {
    expect(
      checklistRoute(
        doc('preparing', 'https://www.torrentearcano.com/checklist-silvestre'),
        false,
        'https://ta-web-dev.up.railway.app',
      ),
    ).toEqual({ kind: 'legacy', href: 'https://www.torrentearcano.com/checklist-silvestre' })
  })

  it('sin enlace a Squarespace, o si el enlace es esta misma web, no tiene página', () => {
    expect(checklistRoute(doc('preparing'), false, 'https://torrentearcano.com')).toEqual({
      kind: 'none',
    })
    expect(
      checklistRoute(
        doc('preparing', 'https://www.torrentearcano.com/checklist-silvestre'),
        false,
        'https://www.torrentearcano.com',
      ),
    ).toEqual({ kind: 'none' })
  })

  it('en la vista previa del panel se ve la página aunque esté En preparación', () => {
    expect(
      checklistRoute(doc('preparing', 'https://www.torrentearcano.com/x'), true, 'https://a.b'),
    ).toEqual({ kind: 'page' })
  })
})

describe('revisión de #115: lo nuevo del esquema en la página', () => {
  const objectives = {
    5: {
      stages: [
        { dofusId: 1, objectives: [{ dofusId: 11, kind: 'free' as const, text: 'Uno' }] },
        { dofusId: 2, objectives: [{ dofusId: 12, kind: 'free' as const, text: 'Dos' }] },
      ],
    },
  }

  it('un primer «detente aquí» sin misión no tapa el que sí la lleva', () => {
    const steps = [
      step('a', {
        legacyNumber: 1,
        segments: [
          { kind: 'stop', text: 'Solo avisa.', quest: null, stopObjective: null },
          { kind: 'stop', text: 'Para aquí.', quest: 5, stopObjective: 1 },
        ],
        quests: [{ quest: quest(5, 'Sangre fría'), kind: 'mandatory' }],
      }),
    ]
    const view = checklistView(data(steps, {}, { stopQuests: objectives }))
    expect(view.steps[0].quests[0].route).toBeDefined()
    expect(view.island.steps[0][2]).toEqual([[1005, 'mandatory', 1]])
  })
})

describe('revisión de #119', () => {
  it('los prerrequisitos se ven aunque solo haya avisos u objetos, sin grupos', () => {
    const only = (prerequisites: object) =>
      checklistView(data([step('a')], { prerequisites } as unknown as Partial<Checklist>))
        .prerequisites.shown
    expect(only({ groups: [], notes: [{ title: 'Aviso', text: 'Texto.' }] })).toBe(true)
    expect(
      only({
        groups: [],
        needs: [{ item: item(10, 'Trigo'), quantity: 1, category: 'resources' }],
      }),
    ).toBe(true)
    expect(only({ groups: [] })).toBe(false)
  })

  it('una opción cuyo objeto ya no existe no se pierde ni cambia la clave de las demás', () => {
    const [view] = checklistView(
      data([
        step('a', {
          needs: [
            {
              item: item(12, 'Pandaburg'),
              quantity: 1,
              alternatives: [{ item: 77, quantity: 1 }],
              category: 'consumables',
            },
            { item: 78, quantity: 2, category: 'resources' },
          ],
        }),
      ]),
    ).steps
    const rows = view.needs.flatMap((group) => group.rows)
    expect(rows.map((row) => row.key)).toEqual(['item:78', '5012|item:77'])
    expect(rows[1].alternatives?.[0]).toMatchObject({
      kind: 'label',
      name: 'Un objeto que ya no existe',
    })
  })

  it('el apartado va en la clave como en build_resources.py (slug), con las claves de la checklist antigua', async () => {
    const { groupKey } = await import('@/lib/checklists/page')
    const { readFileSync } = await import('node:fs')
    for (const id of ['silvestre', 'hielos']) {
      const file = `tests/fixtures/silvestre-checklist/src/dofus/${id}/resources.json`
      let resources: { steps: Record<string, { k: string; g: string | null }[]> }
      try {
        resources = JSON.parse(readFileSync(file, 'utf8'))
      } catch {
        continue
      }
      for (const row of Object.values(resources.steps).flat()) {
        if (row.g) expect(groupKey(row.g)).toBe(row.k.split('@')[1])
      }
    }
    expect(groupKey('Orden: «Espíritu» #2 — ya')).toBe(
      'orden: espiritu #2  ya'.replace(/\s+/g, ' '),
    )
  })

  it('en los totales, lo que se conserva cuenta la mayor cantidad sea cual sea el orden de los pasos', () => {
    const soul = (quantity: number, reusable?: boolean) =>
      step(`s${quantity}`, {
        needs: [
          { item: item(15, 'Piedra'), quantity, category: 'souls', ...(reusable && { reusable }) },
        ],
      })
    const total = (steps: Step[]) => checklistView(data(steps)).totals[0].rows[0].quantity
    expect(total([soul(2, true), soul(1)])).toBe(2)
    expect(total([soul(1), soul(2, true)])).toBe(2)
  })

  it('en los totales, de una fila con misiones opcionales solo cuenta lo de las obligatorias', () => {
    const needs = [{ item: item(15, 'Trigo'), quantity: 12, countedQuantity: 7 }]
    const view = checklistView(data([step('a', { needs })]))
    expect(view.steps[0].needs[0].rows[0].quantity).toBe(12)
    expect(view.totals[0].rows[0].quantity).toBe(7)
  })

  it('un Dofus que da un paso lo dice en los pasos siguientes, y la isla sabe cuál lo da', () => {
    const dofus = item(20, 'Dofus Esmeralda')
    const guide = { id: 1, name: 'Dofus Esmeralda', slug: 'dofus-esmeralda', dofus }
    const needs = [{ item: dofus, quantity: 1, reusable: true }]
    const view = checklistView(
      data([
        step('a', { needs }),
        step('b', { dofus: [guide] }),
        step('c', { needs: [...needs, { item: item(15, 'Trigo'), quantity: 2 }] }),
      ]),
    )
    const given = view.steps.map(({ needs }) =>
      needs.flatMap((group) => group.rows.map((row) => row.givenIn)),
    )
    expect(given).toEqual([[undefined], [], [2, undefined]])
    expect(view.island.items).toEqual([
      ['5020', [1, 3], [], [], [2]],
      ['5015', [3], [], []],
    ])
  })

  it('la isla lleva cada «detente aquí» con misión, no solo el primero', () => {
    const { island } = checklistView(
      data([
        step('a', {
          segments: [
            { kind: 'stop', text: 'Para una.', quest: 5, stopObjective: 1 },
            {
              kind: 'stop',
              text: 'Para otra.',
              quest: 6,
              stopObjective: 0,
              more: [{ quest: 7, stopObjective: 2 }],
            },
          ],
          quests: [
            { quest: quest(5, 'Una'), kind: 'mandatory' },
            { quest: quest(6, 'Otra'), kind: 'mandatory' },
            { quest: quest(7, 'Tercera'), kind: 'mandatory' },
          ],
        }),
      ]),
    )
    expect(island.steps[0][2]).toEqual([
      [1005, 'mandatory', 1],
      [1006, 'mandatory', 0],
      [1007, 'mandatory', 2],
    ])
  })

  it('el paso que cierra a otro es el primero que lo cierra, como CLOSED_BY de silvestre-checklist', () => {
    const view = checklistView(
      data([step('a'), step('b', { closes: ['a'] }), step('c', { closes: ['a'] })]),
    )
    expect(view.steps[0].closedBy).toBe(2)
  })

  it('cada objeto de los prerrequisitos dice en qué prerrequisito se gasta', () => {
    const view = checklistView(
      data([step('a')], {
        prerequisites: {
          groups: [{ title: 'Oficios', rows: [{ key: 'l11', text: 'Campesino nivel 100' }] }],
          needs: [
            { item: item(10, 'Trigo'), quantity: 50, category: 'resources', prerequisite: 'l11' },
          ],
        },
      } as unknown as Partial<Checklist>),
    )
    expect(view.prerequisites.needs[0].rows[0]).toMatchObject({
      prerequisite: 'l11',
      prerequisiteText: 'Campesino nivel 100',
    })
  })
})

describe('dónde se pide un objeto de Objetos', () => {
  it('sus pasos y, con el 0, los prerrequisitos', async () => {
    const { checklistPageStrings: s } = await import('@/lib/checklists/strings')
    expect(s.totalsSteps([3])).toBe('Paso 3')
    expect(s.totalsSteps([3, 5, 8])).toBe('Pasos 3, 5 y 8')
    expect(s.totalsSteps([0])).toBe('Prerrequisitos')
    expect(s.totalsSteps([0, 4])).toBe('Prerrequisitos y paso 4')
  })
})

describe('revisión de #121: lo de los prerrequisitos en Objetos', () => {
  const view = (
    needs: object[],
    groups = [
      {
        title: 'Oficios',
        rows: [
          { key: 'l1', text: 'Uno' },
          { key: 'l2', text: 'Dos' },
        ],
      },
    ],
  ) =>
    checklistView(
      data([step('a')], { prerequisites: { groups, needs } } as unknown as Partial<Checklist>),
    )

  it('una fila sumada lleva todos sus prerrequisitos, y la isla todas las claves', () => {
    const trigo = (prerequisite: string) => ({
      item: item(10, 'Trigo'),
      quantity: 1,
      category: 'resources',
      prerequisite,
    })
    const result = view([trigo('l1'), trigo('l2')])
    expect(result.totals[0].rows[0]).toMatchObject({ prerequisites: ['l1', 'l2'] })
    expect(result.island.prerequisites).toEqual(['l1', 'l2'])
  })

  it('un prerrequisito que ya no existe no cuenta: el objeto se gasta al completarlos todos', () => {
    const result = view([
      { item: item(10, 'Trigo'), quantity: 1, category: 'resources', prerequisite: 'l9' },
    ])
    expect(result.totals[0].rows[0].prerequisites ?? []).toEqual([])
    expect(result.prerequisites.needs[0].rows[0].prerequisite).toBeUndefined()
  })

  it('las claves compuestas de sus filas van en la isla, para la migración', () => {
    const result = checklistView(
      data([
        step('a', {
          needs: [
            {
              item: item(12, 'Pandaburg'),
              quantity: 1,
              alternatives: [{ item: item(13, 'Pandapils'), quantity: 1 }],
            },
            { item: item(14, 'Sacrificio'), quantity: 5, group: 'Misión opcional' },
            { item: item(15, 'Piedra'), quantity: 1 },
          ],
        }),
      ]),
    )
    expect(result.island.compositeKeys).toEqual(['5012|5013', '5014@mision opcional'])
  })
})

describe('revisión de #122: la clave de una fila genérica en todas partes', () => {
  const generic = {
    quest: quest(5, 'Recolección (agricultor)'),
    kind: 'optional',
    label: 'Recolección en los campos de hielo',
    alternatives: [quest(6, 'Recolección (alquimista)')],
    optionalDoneBy: 'b',
  }

  it('el paso que termina una opcional genérica y su parada van con su clave en negativo', () => {
    const { island } = checklistView(
      data([
        step('a', {
          segments: [{ kind: 'stop', text: 'Para.', quest: 5, stopObjective: 0 }],
          quests: [{ ...generic, kind: 'mandatory', optionalDoneBy: null }],
        }),
        step('b', { quests: [generic] }),
      ]),
    )
    expect(island.steps[0][2]).toEqual([[-1005, 'mandatory', 0]])
    expect(island.optionalDoneBy).toEqual([['b', [-1005]]])
  })

  it('una fila con nombre pero sin más misiones no dice «cualquiera de sus 1 misiones»', () => {
    const [view] = checklistView(
      data([step('a', { quests: [{ ...generic, alternatives: [], optionalDoneBy: null }] })]),
    ).steps
    expect(view.quests[0].anyOf).toBeUndefined()
    expect(view.quests[0].name).toBe('Recolección en los campos de hielo')
  })
})

describe('checklistView: el camino de Dofus (el rush)', () => {
  const guide = (id: number, name: string, slug: string, color: string, state = 'published') => ({
    id,
    name,
    slug,
    state,
    color,
    dofus: { id: id + 100, name, image: media(id + 100, `egg-${slug}`) },
  })
  const rush = (steps: Step[]) =>
    checklistView(data(steps, { dofusGuide: null, card: { color: '#e3c565' } } as never))

  it('sin guía de Dofus, el camino son los pasos que dan Dofus, en orden y con sus huevos', () => {
    const view = rush([
      step('a'),
      step('b', { dofus: [guide(1, 'Dofawa', 'dofawa', '#ff9118')] }),
      step('c', {
        dofus: [
          guide(2, 'Dofus de los Hielos', 'dofus-de-los-hielos', '#47c4ff'),
          guide(3, 'Dofus Centelleante', 'dofus-centelleante', '#dee9f6', 'preparing'),
        ],
      }),
    ])

    expect(view.road).toEqual([
      {
        stepId: 'b',
        n: 2,
        dofus: [
          {
            name: 'Dofawa',
            color: '#ff9118',
            href: '/dofawa',
            egg: expect.objectContaining({ src: '/media/egg-dofawa.png' }),
          },
        ],
      },
      {
        stepId: 'c',
        n: 3,
        dofus: [
          expect.objectContaining({ name: 'Dofus de los Hielos', href: '/dofus-de-los-hielos' }),
          // Su guía sigue En preparación: sin enlace.
          expect.not.objectContaining({ href: expect.anything() }),
        ],
      },
    ])
    // La cabecera no tiene un solo huevo: lo pone el camino.
    expect(view.egg).toBeUndefined()
  })

  it('un Dofus sin poblar (una guía en borrador) no sale', () => {
    const view = rush([step('a', { dofus: [5] }), step('b', { dofus: [] })])
    expect(view.road).toBeUndefined()
  })

  it('el rush pone el camino en su cabecera', () => {
    const view = rush([step('a', { dofus: [guide(1, 'Dofawa', 'dofawa', '#ff9118')] })])
    expect(view.roadInHeader).toBe(true)
  })

  it('con guía de su Dofus, la checklist enseña su huevo y el camino solo en la franja', () => {
    const view = checklistView(
      data([
        step('a'),
        step('b', { dofus: [guide(1, 'Dofus de los vigilantes', 'dofus-vigilante', '#1fdcd1')] }),
      ]),
    )
    expect(view.road).toEqual([
      {
        stepId: 'b',
        n: 2,
        dofus: [
          expect.objectContaining({ name: 'Dofus de los vigilantes', href: '/dofus-vigilante' }),
        ],
      },
    ])
    expect(view.roadInHeader).toBeUndefined()
    expect(view.egg?.src).toBe('/media/egg.png')
  })

  it('con guía de su Dofus y sin Dofus en sus pasos, no hay camino', () => {
    const view = checklistView(data([step('a')]))
    expect(view.road).toBeUndefined()
  })
})
