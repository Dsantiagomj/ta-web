import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { ChecklistHeader } from '@/components/checklist/ChecklistHeader'
import { ChecklistTabs } from '@/components/checklist/ChecklistTabs'
import { Prerequisites } from '@/components/checklist/Prerequisites'
import { ProgressStrip } from '@/components/checklist/ProgressStrip'
import { StepDetail } from '@/components/checklist/StepDetail'
import { StepList } from '@/components/checklist/StepList'
import { Totals } from '@/components/checklist/Totals'
import type { ChecklistView, QuestRowView, RoadStopView, StepView } from '@/lib/checklists/page'

// Las partes de la página de una checklist (prototipo A).

const step = (quest: QuestRowView): StepView => ({
  stepId: 'a',
  n: 1,
  label: 'El rey y yo',
  segments: [{ kind: 'stop', parts: ['Para.'] }],
  hasStop: true,
  hasResolve: false,
  closes: [],
  closedBy: null,
  updates: [],
  resumedIn: [],
  quests: [quest],
  needs: [],
  bosses: [],
  note: null,
  search: '',
})

const route = (at: number): QuestRowView => ({
  dofusId: 1,
  name: 'Sangre fría',
  kind: 'mandatory',
  route: {
    objectives: [
      { kind: 'npc', text: 'Ve a ver a Wello' },
      { kind: 'fight', text: 'Vence a 1 x Rey Nidas' },
    ],
    lines: [{ at, kind: 'stop', text: 'Para después de todo.' }],
  },
})

/** Las filas de la ruta de la misión, en orden: «línea» u «objetivo». */
const rows = (html: string) =>
  [...html.matchAll(/<li class="(ck-line[^"]*|ck-o)"/g)].map((match) =>
    match[1].startsWith('ck-line') ? 'línea' : 'objetivo',
  )

describe('StepDetail: la línea de Torre en la ruta de la misión', () => {
  it('va delante del objetivo donde para', () => {
    expect(rows(renderToStaticMarkup(<StepDetail step={step(route(1))} last={1} />))).toEqual([
      'objetivo',
      'línea',
      'objetivo',
    ])
  })

  it('si para después del último objetivo, va al final en vez de perderse', () => {
    for (const at of [2, 5]) {
      const html = renderToStaticMarkup(<StepDetail step={step(route(at))} last={1} />)
      expect(rows(html)).toEqual(['objetivo', 'objetivo', 'línea'])
      expect(html).toContain('Para después de todo.')
    }
  })
})

it('el paso deja vacío el hueco del tablero (C1), con su stepId, igual para todos', () => {
  const html = renderToStaticMarkup(<StepDetail step={step(route(0))} last={1} />)
  expect(html).toMatch(/<span[^>]*data-board-step="a"[^>]*><\/span>/)
  expect(html).not.toContain('Buscar gente')
})

describe('StepDetail: lo que trae el Silvestre', () => {
  it('varias líneas en una misión, cada una delante de su objetivo', () => {
    const quest = route(0)
    quest.route!.lines = [
      { at: 0, kind: 'resolve', text: 'Se hacen las peleas.' },
      { at: 1, kind: 'stop', text: 'Hasta la mazmorra.' },
    ]
    const html = renderToStaticMarkup(<StepDetail step={step(quest)} last={1} />)
    expect(rows(html)).toEqual(['línea', 'objetivo', 'línea', 'objetivo'])
    expect(html).toContain('ck-line--resolve')
  })

  it('los avisos de la guía van resaltados en su tramo, con su tipo', () => {
    const withCalls: StepView = {
      ...step(route(0)),
      segments: [
        { kind: 'plain', parts: ['Logro.'] },
        { kind: 'tip', parts: ['(Se pueden encadenar)'] },
        { kind: 'must', parts: ['Hay que tomar la misión.'] },
      ],
    }
    const html = renderToStaticMarkup(<StepDetail step={withCalls} last={1} />)
    expect(html).toContain('<mark class="hl hl--tip">(Se pueden encadenar)</mark>')
    expect(html).toContain('<mark class="hl hl--must">Hay que tomar la misión.</mark>')
  })

  it('cada misión y logro citados llevan su icono y su tipo delante de las comillas', () => {
    const withMentions: StepView = {
      ...step(route(0)),
      segments: [
        {
          kind: 'plain',
          parts: [
            'Termina ',
            { text: 'Fantasmas', href: '/fantasmas', kind: 'quest', open: '«', close: '»' },
            ' de ',
            { text: 'Destino Aventura', kind: 'achievement', open: '«', close: '»' },
            '.',
          ],
        },
      ],
    }
    const html = renderToStaticMarkup(<StepDetail step={withMentions} last={1} />)
    expect(html).toContain(
      'Termina <span class="ck-ref"><img class="ck-ref__i" src="/img/game/mision.webp" width="70" height="70" alt="" loading="lazy" decoding="async"/><span class="sr-only">Misión </span>«</span><a href="/fantasmas">Fantasmas</a>» de ',
    )
    expect(html).toContain(
      '<span class="ck-ref"><img class="ck-ref__i" src="/img/game/logro.webp" width="28" height="28" alt="" loading="lazy" decoding="async"/><span class="sr-only">Logro </span>«</span>Destino Aventura».',
    )
  })

  it('si el texto ya dice «Logro» delante, el lector de pantalla no lo repite', () => {
    const said: StepView = {
      ...step(route(0)),
      segments: [
        {
          kind: 'plain',
          parts: ['Logro ', { text: 'X', kind: 'achievement', said: true, open: '«', close: '»' }],
        },
      ],
    }
    const html = renderToStaticMarkup(<StepDetail step={said} last={1} />)
    expect(html).toContain('decoding="async"/>«</span>X»')
    expect(html).not.toContain('<span class="sr-only">Logro </span>')
  })

  it('una fila con alternativas nombra cada opción con su cantidad', () => {
    const withNeeds: StepView = {
      ...step(route(0)),
      needs: [
        {
          category: 'consumables',
          title: 'Consumibles',
          rows: [
            {
              kind: 'item',
              key: '7045|7047',
              name: 'Pandaburg',
              quantity: 1,
              alternatives: [{ kind: 'item', key: '7047', name: 'Pandapils', quantity: 1 }],
            },
          ],
        },
      ],
    }
    const html = renderToStaticMarkup(<StepDetail step={withNeeds} last={1} />)
    expect(html).toContain('data-own="7045|7047#a"')
    expect(html).toMatch(/Pandaburg.*o .*1 ×.*Pandapils/)
  })

  it('una fila genérica dice con cuántas misiones vale', () => {
    const generic: QuestRowView = {
      dofusId: -1841,
      name: 'Misión de clase',
      kind: 'mandatory',
      anyOf: 19,
    }
    const html = renderToStaticMarkup(<StepDetail step={step(generic)} last={1} />)
    expect(html).toContain('data-q="-1841"')
    expect(html).toContain('Vale con cualquiera de sus 19 misiones')
  })

  it('dice qué pasos avanza y en cuál se retoma', () => {
    const html = renderToStaticMarkup(
      <StepDetail step={{ ...step(route(0)), updates: [84], resumedIn: [93] }} last={1} />,
    )
    expect(html).toContain('avanza el 84')
    expect(html).toContain('se retoma en el 93')
  })
})

describe('lo que cierra un paso en la lista', () => {
  /** El texto de la línea de lo que cierra, sin etiquetas, o null si no la hay. */
  const relLine = (view: StepView) => {
    const html = renderToStaticMarkup(<StepList slug="dofus-nebuloso" steps={[view]} />)
    const line = html.match(/<span class="ck-row__rel">(.*?)<\/span><\/span><\/a>/)
    return line ? line[1].replace(/<[^>]+>/g, '') : null
  }

  it('va en una línea de texto bajo el nombre, sin píldoras', () => {
    const view = { ...step(route(0)), closes: [72, 73, 85, 86] }
    const html = renderToStaticMarkup(<StepList slug="dofus-nebuloso" steps={[view]} />)
    expect(relLine(view)).toBe('Cierra 72, 73, 85 y 86')
    expect(html).not.toContain('ck-tag')
    expect(html).toContain('<span class="ck-row__done">')
  })

  it('un solo paso cerrado dice «el»', () => {
    expect(relLine({ ...step(route(0)), closes: [46] })).toBe('Cierra el 46')
  })

  it('dónde se cierra va primero y en su color, en la misma línea', () => {
    const view = { ...step(route(0)), closedBy: 94, closes: [82] }
    expect(relLine(view)).toBe('Se cierra en el 94 · cierra el 82')
    expect(renderToStaticMarkup(<StepList slug="dofus-nebuloso" steps={[view]} />)).toContain(
      '<span class="ck-row__stop">Se cierra en el 94</span>',
    )
  })

  it('un paso que no cierra nada ni se cierra después no lleva la línea', () => {
    expect(relLine(step(route(0)))).toBeNull()
  })
})

describe('la nota de una misión', () => {
  it('va en su propia línea, aparte de su tipo', () => {
    const quest: QuestRowView = {
      dofusId: 2,
      name: 'Toma de conciencia',
      kind: 'take',
      note: 'La guía no la retoma.',
    }
    const html = renderToStaticMarkup(<StepDetail step={step(quest)} last={1} />)
    expect(html).toContain('<span class="ck-q__m">Solo tomarla</span>')
    expect(html).toContain('<span class="ck-q__m ck-q__note">La guía no la retoma.</span>')
  })

  it('sin tipo ni alternativas, solo la nota', () => {
    const quest: QuestRowView = { dofusId: 3, name: 'Birk', kind: 'mandatory', note: 'Hasta aquí.' }
    const html = renderToStaticMarkup(<StepDetail step={step(quest)} last={1} />)
    expect(html).toContain('<span class="ck-q__m ck-q__note">Hasta aquí.</span>')
    expect(html).not.toContain('<span class="ck-q__m"> · ')
  })
})

describe('la zona del paso', () => {
  const withZone = { ...step(route(0)), zone: 'Anutropía' }

  it('va bajo el nombre en la lista y en el banner del paso', () => {
    expect(renderToStaticMarkup(<StepList slug="dofus-nebuloso" steps={[withZone]} />)).toContain(
      '<span class="ck-row__z">Anutropía</span>',
    )
    expect(renderToStaticMarkup(<StepDetail step={withZone} last={1} />)).toContain(
      '<span class="ck-dh__zone">Anutropía</span>',
    )
  })

  it('sin zona no se pinta nada', () => {
    const list = renderToStaticMarkup(<StepList slug="dofus-nebuloso" steps={[step(route(0))]} />)
    expect(list).not.toContain('ck-row__z')
  })
})

describe('los tramos de la lista', () => {
  const at = (n: number, extra: Partial<StepView> = {}): StepView => ({
    ...step(route(0)),
    stepId: `s${n}`,
    n,
    ...extra,
  })

  it('sin tramos, la lista es la de siempre: una sola, «Pasos», sin títulos', () => {
    const html = renderToStaticMarkup(<StepList slug="dofus-nebuloso" steps={[at(1), at(2)]} />)
    expect(html).toContain('<ol class="ck-rows" role="list" aria-label="Pasos">')
    expect(html).not.toContain('ck-tramo')
    expect(html.match(/<ol /g)).toHaveLength(1)
  })

  it('cada tramo con su título, su entrada y su lista; los pasos de antes, sin título', () => {
    const html = renderToStaticMarkup(
      <StepList
        slug="dofus-nebuloso"
        steps={[
          at(1),
          at(2, { section: { title: 'Nivel 1 a 20 · Incarnam' } }),
          at(3),
          at(4, { section: { title: 'Nivel 200', intro: 'Cada jefe se pasa una vez.' } }),
        ]}
      />,
    )
    expect(html).toContain('<ol class="ck-rows" role="list" aria-label="Pasos">')
    expect(html).toContain(
      '<section class="ck-tramo" aria-labelledby="ck-tramo-2"><h3 class="ck-tramo__h" id="ck-tramo-2">Nivel 1 a 20 · Incarnam</h3><ol class="ck-rows" role="list" aria-labelledby="ck-tramo-2">',
    )
    expect(html).toContain(
      '<h3 class="ck-tramo__h" id="ck-tramo-4">Nivel 200</h3><p class="ck-tramo__intro">Cada jefe se pasa una vez.</p>',
    )
    // Los números siguen siendo los de toda la checklist, sin cifras en los títulos.
    expect([...html.matchAll(/data-n="(\d+)"/g)].map((m) => m[1])).toEqual(['1', '2', '3', '4'])
    expect(html.match(/<ol /g)).toHaveLength(3)
  })
})

describe('StepDetail: las madres y sus hijas', () => {
  it('una línea dice qué hijas se hacen, delante del objetivo donde empiezan', () => {
    const quest = route(5)
    quest.route!.kids = [{ at: 1, names: ['Hija', 'Otra hija'] }]
    const html = renderToStaticMarkup(<StepDetail step={step(quest)} last={1} />)
    expect(rows(html)).toEqual(['objetivo', 'línea', 'objetivo', 'línea'])
    expect(html).toContain('Aquí se hacen también «Hija» y «Otra hija».')
  })
})

describe('el progreso en el paso', () => {
  const plain = (kind: QuestRowView['kind']): QuestRowView => ({
    dofusId: 7,
    name: 'Otra',
    kind,
  })

  it('cada misión que se hace lleva su casilla, con el paso al que pertenece; la de solo tomarla, no', () => {
    const html = renderToStaticMarkup(<StepDetail step={step(plain('mandatory'))} last={2} />)
    expect(html).toContain('data-q-hit')
    expect(html).toContain('aria-label="Marcar «Otra» como hecha"')
    // data-q-step: «data-step» es el del artículo del paso, que la isla busca por él
    expect(html).toMatch(/<li class="ck-q" data-q="7" data-q-step="1"/)
    expect(html.match(/data-step="1"/g)).toHaveLength(1)
    expect(renderToStaticMarkup(<StepDetail step={step(plain('take'))} last={2} />)).not.toContain(
      'data-q-hit',
    )
  })

  it('el pie lleva «Completar paso N»', () => {
    const html = renderToStaticMarkup(<StepDetail step={step(plain('mandatory'))} last={2} />)
    expect(html).toContain('data-complete="1"')
    expect(html).toContain('Completar paso 1')
  })

  it('cada fila de Necesitarás se marca como conseguida para ese paso', () => {
    const withNeeds: StepView = {
      ...step(plain('mandatory')),
      needs: [
        {
          category: 'resources',
          title: 'Recursos',
          rows: [{ kind: 'label', key: 'x:kama', name: 'Kama', quantity: 1 }],
        },
      ],
    }
    const html = renderToStaticMarkup(<StepDetail step={withNeeds} last={2} />)
    expect(html).toContain('data-own="x:kama#a"')
    expect(html).toContain('aria-label="Ya tengo Kama"')
  })

  // Lo que Torre pide con su texto y no es un objeto de DofusDB: con el icono del juego que ya
  // tenía en la checklist antigua, o la piedra de alma en las almas. Nunca un rombo vacío.
  const LABEL_ROWS = [
    ['souls', 'Las 337 almas de «La eterna cosecha»', '/img/game/piedras-de-alma/gigantesca.webp'],
    ['resources', 'Kama', '/img/game/kamas.webp'],
    ['resources', 'Captura de almas', '/img/game/hechizos/captura-de-almas.webp'],
    [
      'resources',
      'Recursos recolectables de los reinos de tinta y papel',
      '/img/game/recolectables.webp',
    ],
  ] as const

  it.each(LABEL_ROWS)(
    'una fila de texto de %s (%s) lleva su icono del juego',
    (category, name, src) => {
      const row = { kind: 'label' as const, key: 'x:texto', name, quantity: 1 }
      const withNeeds = {
        ...step(plain('mandatory')),
        needs: [{ category, title: 'Grupo', rows: [row] }],
      }
      const needs = renderToStaticMarkup(<StepDetail step={withNeeds} last={2} />)
      expect(needs).toMatch(new RegExp(`<span class="well"[^>]*><img src="${src}"`))
      const totals = [{ category, title: 'Grupo', rows: [{ ...row, steps: [1] }] }]
      const view = { totals, soonSteps: [], steps: [] } as unknown as Parameters<
        typeof Totals
      >[0]['view']
      expect(renderToStaticMarkup(<Totals view={view} />)).toMatch(
        new RegExp(`<span class="ck-slot__w[^>]*><img src="${src}"`),
      )
    },
  )

  it('cada paso de la lista lleva su casilla', () => {
    const html = renderToStaticMarkup(
      <StepList slug="dofus-nebuloso" steps={[step(plain('mandatory'))]} />,
    )
    expect(html).toContain('data-step-check="1"')
    expect(html).toContain('aria-label="Paso 1 hecho"')
  })
})

describe('el progreso antes de que llegue su código', () => {
  it('las casillas y botones del progreso salen desactivados: la isla los activa al cargarlo', () => {
    const quest: QuestRowView = { dofusId: 7, name: 'Otra', kind: 'mandatory' }
    const list = renderToStaticMarkup(<StepList slug="dofus-nebuloso" steps={[step(quest)]} />)
    expect(list).toMatch(
      /<input type="checkbox" class="checkbox ck-js"[^>]*data-step-check="1"[^>]*disabled=""/,
    )
    expect(list).toMatch(/data-ck-f="todo"[^>]*disabled=""|disabled=""[^>]*data-ck-f="todo"/)
    const detail = renderToStaticMarkup(<StepDetail step={step(quest)} last={2} />)
    expect(detail).toMatch(/data-q-hit="true"[^>]*disabled=""|disabled=""[^>]*data-q-hit="true"/)
    expect(detail).toMatch(
      /<button type="button" class="ck-btn ck-complete" data-complete="1"[^>]*disabled=""/,
    )
  })
})

describe('revisión de #119', () => {
  const twoItems: StepView['needs'] = [
    {
      category: 'consumables',
      title: 'Consumibles',
      rows: [
        {
          kind: 'item',
          key: '7045|7047',
          name: 'Pandaburg',
          quantity: 1,
          alternatives: [{ kind: 'item', key: '7047', name: 'Pandapils', quantity: 1 }],
        },
      ],
    },
  ]

  it('con varias opciones, cada objeto copia solo su nombre: cada uno lleva su propio copyhost', () => {
    const html = renderToStaticMarkup(
      <StepDetail step={{ ...step(route(0)), needs: twoItems }} last={1} />,
    )
    const row = html.match(/<li class="([^"]*ck-need[^"]*)"/)![1]
    expect(row).not.toContain('copyhost')
    expect(html.match(/<span class="copyhost ck-opt[ "]/g)).toHaveLength(2)
  })

  it('cada prerrequisito es una tarjeta: su casilla, su icono, su texto, «Opcional» y su guía', () => {
    const view = {
      prerequisites: {
        intro: null,
        notes: [],
        needs: [],
        groups: [
          {
            title: 'Logros previos',
            rows: [
              {
                key: 'l10',
                text: 'Isla de Otomaï: Logro "Altos vuelos", misión 1. (Opcional pero útil)',
                zone: 'Isla de Otomaï',
                title: 'Logro "Altos vuelos", misión 1',
                detail: 'Útil',
                optional: true,
                icon: { kind: 'quest' },
                href: '/altos-vuelos',
              },
              {
                key: 'o4',
                text: 'Minero y Alquimista nivel 40',
                title: 'Minero y Alquimista',
                detail: 'Nivel 40',
                optional: false,
                icon: { kind: 'jobs', jobs: ['minero', 'alquimista'] },
              },
            ],
          },
        ],
      },
    } as unknown as ChecklistView
    const html = renderToStaticMarkup(<Prerequisites view={view} />)

    // La casilla sigue guardando el progreso con la clave de Torre.
    expect(html).toContain('data-pre-check="l10"')
    expect(html).toContain('<label for="ck-pre-l10" class="ck-pre__body"')
    expect(html).toContain('<span class="ck-pre__zone">Isla de Otomaï</span>')
    expect(html).toContain(
      '<span class="ck-pre__t">Logro &quot;Altos vuelos&quot;, misión 1</span>',
    )
    expect(html).toContain('<li class="ck-pre" data-optional="">')
    expect(html).toContain('<span class="ck-pre__tag" aria-hidden="true">Opcional</span>')
    expect(html).toMatch(
      /<a class="ck-pre__guide hit-target" href="\/altos-vuelos"[^>]*target="_blank"/,
    )
    // Dos oficios, dos iconos en fila.
    expect(html).toContain('data-n="2"')
    expect(html).toContain('/img/game/oficios/minero.webp')
    expect(html).toContain('/img/game/oficios/alquimista.webp')
    // El contador del grupo lo rellena el progreso.
    expect(html).toContain('data-ck-pg-n')
  })

  it('los avisos de Torre van juntos en «Antes de empezar», cada uno una nota con su título', () => {
    const view = {
      prerequisites: {
        intro: null,
        notes: [
          { title: 'Empieza el Dofus Ocre cuanto antes', text: 'Es larga.' },
          { title: 'La guía sigue la orden Espíritu de la salvación', text: 'Solo esa.' },
        ],
        needs: [],
        groups: [],
      },
    } as unknown as ChecklistView
    const html = renderToStaticMarkup(<Prerequisites view={view} />)

    expect(html).toContain(
      '<section class="ck-notes" aria-labelledby="ck-notes-h"><h3 class="ck-micro ck-notes__h" id="ck-notes-h">Antes de empezar</h3>',
    )
    expect(html).toContain(
      '<div class="ck-notes__i" role="note" aria-labelledby="ck-note-0"><h4 class="ck-notes__t" id="ck-note-0">Empieza el Dofus Ocre cuanto antes</h4><p class="ck-notes__p">Es larga.</p></div>',
    )
    expect(html).toContain('id="ck-note-1">La guía sigue la orden Espíritu de la salvación</h4>')
    expect(html).not.toContain('class="callout"')
  })

  it('sin avisos no hay «Antes de empezar»', () => {
    const view = {
      prerequisites: { intro: null, notes: [], needs: [], groups: [] },
    } as unknown as ChecklistView
    expect(renderToStaticMarkup(<Prerequisites view={view} />)).not.toContain('ck-notes')
  })

  it('la pestaña de prerrequisitos sale aunque solo haya avisos', () => {
    const view = {
      prerequisites: { count: 0, shown: true },
      totalsCount: 0,
    } as unknown as Parameters<typeof ChecklistTabs>[0]['view']
    expect(renderToStaticMarkup(<ChecklistTabs view={view} />)).toContain('data-tab="pre"')
  })

  it('en Objetos, una fila con apartado lo dice en su casilla', () => {
    const view = {
      totals: [
        {
          category: 'resources',
          title: 'Recursos',
          rows: [
            {
              kind: 'item',
              key: '1@mision opcional',
              name: 'Pepita',
              quantity: 5,
              group: 'Misión opcional',
              steps: [1],
            },
          ],
        },
      ],
      soonSteps: [1],
      steps: [],
    } as unknown as Parameters<typeof Totals>[0]['view']
    expect(renderToStaticMarkup(<Totals view={view} />)).toContain(
      '<span class="ck-slot__g">Misión opcional</span>',
    )
  })

  it('en Objetos, un buscador y cada casilla con sus nombres sin tildes', () => {
    const view = {
      totals: [
        {
          category: 'consumables',
          title: 'Consumibles',
          rows: [
            {
              kind: 'item',
              key: '1',
              name: 'Pandaburg',
              quantity: 1,
              alternatives: [{ kind: 'item', name: 'Pandapils Élfico', quantity: 1 }],
              steps: [1],
            },
          ],
        },
      ],
      soonSteps: [1],
      steps: [],
    } as unknown as Parameters<typeof Totals>[0]['view']
    const html = renderToStaticMarkup(<Totals view={view} />)
    expect(html).toContain('<span class="sr-only">Buscar un objeto por su nombre</span>')
    expect(html).toContain('placeholder="Buscar objeto"')
    expect(html).toContain('data-search="pandaburg pandapils elfico"')
  })
})

describe('el camino de Dofus del rush', () => {
  const egg = (name: string) => ({ src: `/media/${name}.png`, width: 128, height: 128, alt: '' })
  const road: RoadStopView[] = [
    {
      stepId: 'a',
      n: 5,
      dofus: [{ name: 'Dofawa', color: '#ff9118', egg: egg('dofawa'), href: '/dofawa' }],
    },
    {
      stepId: 'b',
      n: 190,
      dofus: [
        { name: 'Dofus de los Hielos', color: '#47c4ff', egg: egg('hielos') },
        { name: 'Dofus Centelleante', color: '#dee9f6', egg: egg('centelleante') },
      ],
    },
  ]
  const view = {
    title: 'Checklist del Rush de todos los Dofus',
    description: 'Del Dofawa al Vulbis.',
    name: 'Rush de todos los Dofus',
    steps: [],
    road,
    roadInHeader: true,
  } as unknown as ChecklistView

  it('la cabecera enseña el primer Dofus y su línea; los demás esperan ocultos', () => {
    const html = renderToStaticMarkup(<ChecklistHeader view={view} />)
    const eggs = [...html.matchAll(/data-road-egg="(\d+)"( hidden="")?/g)].map((m) => [
      m[1],
      Boolean(m[2]),
    ])
    expect(eggs).toEqual([
      ['0', false],
      ['1', true],
    ])
    // El 190 da dos: sus dos huevos van juntos.
    expect(html.match(/class="ck-rh__e"/g)).toHaveLength(3)
    expect(html).toContain(
      'Siguiente Dofus: <a href="#paso-5" data-pick="5">Dofawa</a>, en el paso 5.',
    )
    expect(html).toContain(
      'Siguiente Dofus: <a href="#paso-190" data-pick="190">Dofus de los Hielos</a> y <a href="#paso-190" data-pick="190">Dofus Centelleante</a>, en el paso 190.',
    )
    expect(html).toMatch(
      /data-road-line="end" hidden="">Camino terminado: <a[^>]*>Dofus de los Hielos<\/a> y <a[^>]*>Dofus Centelleante<\/a> fueron los últimos\./,
    )
  })

  it('la franja lleva «Dofus del camino»: cada paso con sus huevos y su número', () => {
    const html = renderToStaticMarkup(<ProgressStrip view={view} />)
    expect(html).toContain('Dofus del camino')
    const stops = [...html.matchAll(/data-road-stop="(\d+)" data-road-step="(\w+)"/g)].map((m) => [
      m[1],
      m[2],
    ])
    expect(stops).toEqual([
      ['0', 'a'],
      ['1', 'b'],
    ])
    expect(html).toContain('aria-label="Dofus de los Hielos y Dofus Centelleante, paso 190"')
    expect(html.match(/class="ck-road__egg"/g)).toHaveLength(3)
  })

  it('una checklist de un solo Dofus no lleva camino', () => {
    const one = { ...view, road: undefined } as ChecklistView
    expect(renderToStaticMarkup(<ProgressStrip view={one} />)).not.toContain('ck-road')
    expect(renderToStaticMarkup(<ChecklistHeader view={one} />)).not.toContain('data-road')
  })

  it('una checklist de un solo Dofus lleva su camino en la franja, no en la cabecera', () => {
    const one = { ...view, egg: egg('silvestre'), roadInHeader: undefined } as ChecklistView
    const strip = renderToStaticMarkup(<ProgressStrip view={one} />)
    expect(strip).toContain('Dofus del camino')
    expect(strip.match(/data-road-stop=/g)).toHaveLength(2)
    const header = renderToStaticMarkup(<ChecklistHeader view={one} />)
    expect(header).not.toContain('data-road')
    expect(header).not.toContain('ck-egg--road')
    expect(header).toContain('src="/media/silvestre.png"')
  })
})
