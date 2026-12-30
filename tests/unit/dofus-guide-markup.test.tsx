import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { DofusBar, DofusEnd } from '@/components/dofus/DofusEnd'
import { DofusBefore } from '@/components/dofus/DofusNeeds'
import { DofusPath, pathScenes } from '@/components/dofus/DofusPath'
import type { DofusGuideView, DofusQuestCard, PartView } from '@/lib/dofus-guides/page'
import { pathStops } from '@/lib/dofus-guides/path-view'
import type { GuideContent, RichTextState } from '@/lib/guides/page'

// La guía de un Dofus tal como la pinta el servidor (DESIGN.md, Dofus guide page): se lee entera sin
// JavaScript, con lo que hace falta antes de salir, el camino por paradas y el final.

const rich = (...paragraphs: string[]) =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: paragraphs.map((value) => ({
        type: 'paragraph',
        version: 1,
        children: [{ type: 'text', text: value, version: 1 }],
      })),
    },
  }) as unknown as RichTextState

const icon = { src: '/img/item-366.webp', width: 96, height: 96 }
const boss = { src: '/api/media/file/wey-wabbit.png', width: 128, height: 128 }
const giver = { src: '/api/media/file/pnj.png', width: 64, height: 96 }
const scene = { src: '/media/amakna.webp', width: 1600, height: 900 }
const text = (markup: string) => markup.replace(/<[^>]+>/g, '')
const rowsOf = (markup: string) => markup.split(/<li(?=[ >])/).slice(1)
const empty: GuideContent = { intro: [], steps: [], outro: [] }

describe('Antes de salir', () => {
  const needs: NonNullable<DofusGuideView['needs']> = {
    title: 'Necesitarás',
    note: '(no te he puesto los recursos de Incarnam)',
    groups: [
      {
        key: 'mazmorras',
        name: 'Mazmorras',
        parts: [
          {
            rows: [
              {
                kind: 'note',
                text: rich('Mazmorra Wey Wabbit.'),
                quantity: 1,
                dungeon: true,
                boss,
              },
              { kind: 'note', text: rich('Mazmorras nivel 200'), dungeon: true },
            ],
          },
          { subtitle: '1 × Mazmorra:', rows: [{ kind: 'note', text: rich('Malefíscof.') }] },
        ],
      },
      {
        key: 'recursos',
        name: 'Recursos',
        parts: [
          {
            rows: [
              { kind: 'note', text: rich('Piedras de alma.', 'También del mercadillo.') },
              { kind: 'item', item: { name: 'Pandasahi', icon }, quantity: 3 },
              { kind: 'item', item: { name: 'Pandaporo' }, quantity: 1, or: true, note: '(o más)' },
            ],
          },
        ],
      },
    ],
  }
  const html = renderToStaticMarkup(
    <DofusBefore
      prerequisites={[
        { kind: 'text', text: rich('Nivel mínimo 120.') },
        {
          kind: 'quest',
          label: 'La hechicera de los pantanos',
          href: '/la-hechicera',
          giver,
          meta: 'Misión de Cania, nivel 120',
        },
        { kind: 'achievement', label: 'Cazadores cazados', href: '/cazadores-cazados' },
      ]}
      needs={needs}
    />,
  )
  const cut = html.indexOf('id="dg-necesitaras"')
  const [before, after] = [html.slice(0, cut), html.slice(cut)]

  it('un prerrequisito que es una misión se abre entero y dice quién la da, dónde y su nivel', () => {
    const [sentence, quest, achievement] = rowsOf(before)
    expect(sentence).not.toContain('<img')
    expect(quest).toContain('pnj.png')
    expect(quest).toContain('<a href="/la-hechicera">La hechicera de los pantanos</a>')
    expect(text(quest!)).toContain('Misión de Cania, nivel 120')
    expect(achievement).toContain('/img/game/logro.webp')
    expect(text(achievement!)).toContain('Logro')
  })

  it('las notas llevan el jefe de su mazmorra o el icono, y la cantidad delante', () => {
    const [named, generic, nested] = rowsOf(after)
    expect(named).toContain('wey-wabbit.png')
    expect(text(`<li${named}`)).toBe('1 × Mazmorra Wey Wabbit.')
    expect(generic).toContain('/img/game/jefes/crunchidor.webp')
    expect(nested).not.toContain('<img')
    expect(text(after).indexOf('1 × Mazmorra:')).toBeLessThan(text(after).indexOf('Malefíscof.'))
  })

  it('los objetos van primero y se copian; la otra opción dice «o»', () => {
    const [, , , first, second, note] = rowsOf(after)
    expect(first).toContain('data-copy="Pandasahi"')
    expect(text(`<li${first}`)).toBe('3 × Pandasahi')
    expect(second).toContain('data-copy="Pandaporo"')
    expect(text(`<li${second}`)).toBe('o 1 × Pandaporo (o más)')
    expect(text(`<li${note}`)).toContain('También del mercadillo.')
  })

  it('una lista corta va entera; una larga se corta, con su botón', () => {
    expect(html).not.toContain('data-long')
    const rows = Array.from({ length: 15 }, (_, index) => ({
      kind: 'item' as const,
      item: { name: `Objeto ${index}` },
      quantity: 1,
    }))
    const long = renderToStaticMarkup(
      <DofusBefore
        prerequisites={[]}
        needs={{ title: 'Necesitarás', groups: [{ key: 'otros', name: '', parts: [{ rows }] }] }}
      />,
    )
    expect(long).toContain('data-long=""')
    expect(text(long)).toContain('Ver todo lo que necesitas')
    // Los quince están en la página: el botón solo los enseña.
    expect(rowsOf(long)).toHaveLength(15)
  })

  it('sin nada que preparar no hay sección', () => {
    expect(renderToStaticMarkup(<DofusBefore prerequisites={[]} needs={null} />)).toBe('')
  })
})

describe('El camino', () => {
  const quests: DofusQuestCard[] = [
    {
      position: 1,
      title: 'El libro de los toros',
      href: '/el-libro',
      level: 110,
      giver,
      questIds: [501],
    },
    { position: 2, title: 'El cazador cazado', note: '(solo empezarla)' },
    {
      position: 3,
      title: 'La fatalidad - El destino',
      links: [
        { text: 'La fatalidad', href: '/la-fatalidad' },
        { text: ' - ' },
        { text: 'El destino', href: '/el-destino' },
      ],
      level: 30,
    },
    { kind: 'link', position: 3, title: 'Logro: Cazadores cazados', href: '/cazadores' },
  ]
  const achievement = (name: string, own = quests): PartView => ({
    kind: 'achievement',
    achievement: { name, href: `/${name}`, disabled: false, quests: own },
  })
  const path = (parts: PartView[], view: Partial<Parameters<typeof DofusPath>[0]['view']> = {}) => {
    const stops = pathStops(parts, {
      places: new Map([[501, { scene }]]),
      body: Boolean(view.body),
    })
    return renderToStaticMarkup(
      <DofusPath view={{ stops, body: empty, outro: null, ...view }} scenes={pathScenes(stops)} />,
    )
  }

  it('cada misión: quien la da, su título, que abre la guía, su nivel y su paisaje', () => {
    const [first] = rowsOf(path([achievement('plof')]))
    expect(first).toContain('id="m1"')
    expect(first).toContain('data-q="501"')
    expect(first).toContain('data-scene="0"')
    expect(first).toContain('pnj.png')
    expect(first).toContain('<a href="/el-libro">El libro de los toros</a>')
    expect(text(first!)).toContain('Nivel 110')
  })

  it('sin guía, sin enlace, y lo dice junto a la nota de Torre; sin PNJ, el libro', () => {
    const [, second] = rowsOf(path([achievement('plof')]))
    expect(second).not.toContain('<a ')
    expect(second).toContain('/img/game/mision.webp')
    expect(text(second!)).toContain('Sin guía todavía (solo empezarla)')
  })

  it('una fila de varias guías enlaza cada trozo; lo que no es misión no se marca', () => {
    const [, , third, fourth] = rowsOf(path([achievement('plof')]))
    expect(third).toContain('<a href="/la-fatalidad">La fatalidad</a>')
    expect(third).toContain('<a href="/el-destino">El destino</a>')
    expect(fourth).toContain('<a href="/cazadores">Logro: Cazadores cazados</a>')
    expect(fourth).not.toContain('data-q')
    expect(fourth).not.toContain('Sin guía todavía')
  })

  it('cada parada dice qué logro es; con uno solo, que no hay más', () => {
    expect(text(path([achievement('uno'), achievement('dos')]))).toContain('Logro 2 de 2')
    expect(text(path([achievement('uno')]))).toContain('Un solo logro')
    expect(text(path([{ kind: 'quest', quest: quests[0]! }]))).toContain('Una sola misión')
  })

  it('el paso a paso es una parada, con sus bloques y un solo h2; el cierre va al final', () => {
    const body: GuideContent = {
      intro: [{ kind: 'richText', key: 'a', content: rich('Allí encontrarás a Gobalden.') }],
      steps: [
        {
          key: 'c',
          coordinates: { x: 38, y: -80 },
          blocks: [{ kind: 'richText', key: 'd', content: rich('Habla con Goblepino.') }],
        },
      ],
      outro: [],
    }
    const html = path([], { body, outro: rich('¡Suerte!') })
    expect(html.match(/<h2[ >]/g)).toHaveLength(1)
    expect(text(html)).toContain('Paso a paso')
    expect(html).toContain('38,-80')
    expect(text(html).indexOf('¡Suerte!')).toBeGreaterThan(text(html).indexOf('Goblepino'))
  })
})

describe('El final y la barra', () => {
  const egg = { src: '/huevo.webp', width: 128, height: 128 }
  const eggs: DofusGuideView['eggs'] = [
    {
      name: 'Dofus Cacao',
      href: '/dofus-cacao',
      current: true,
      next: false,
      egg,
      meta: '9 misiones',
    },
    { name: 'Dokoko', href: '/dokoko', current: false, next: true, egg, meta: '4 misiones' },
  ]
  const view = {
    title: 'Dofus Cacao',
    egg,
    eggs,
    rewards: rich('Un título.'),
    rewardItems: [
      { item: { name: 'Domakuro' }, quantity: 1, href: '/domakuro' },
      { item: { name: 'Dofus Esmeralda' } },
    ],
  } as unknown as DofusGuideView

  it('las recompensas: los objetos primero, con su enlace, y no se copian', () => {
    const html = renderToStaticMarkup(<DofusEnd view={view} />)
    expect(text(html)).toContain('Tu Dofus Cacao')
    expect(html).toContain('<a href="/domakuro">Domakuro</a>')
    expect(text(html)).toContain('1 × Domakuro')
    expect(html).not.toContain('data-copy')
    expect(html.indexOf('Domakuro')).toBeLessThan(html.indexOf('Un título.'))
  })

  it('«¿Cuál sigue?» nombra el que viene y dice cuál estás viendo', () => {
    const html = renderToStaticMarkup(<DofusEnd view={view} />)
    expect(html).toMatch(/<a href="\/dofus-cacao"[^>]*aria-current="page"[^>]*data-meta="La guía/)
    expect(text(html)).toContain('Dokoko 4 misiones')
  })

  it('la barra: el comienzo, cada parada y el huevo; el panel, solo si hace falta algo', () => {
    const bar = [
      { id: 'p1', label: 'Uno' },
      { id: 'p2', label: 'Dos' },
    ]
    const html = renderToStaticMarkup(<DofusBar view={{ bar, needs: null, stops: [], egg }} />)
    expect([...html.matchAll(/href="([^"]+)"/g)].map(([, href]) => href)).toEqual([
      '#contenido',
      '#p1',
      '#p2',
      '#fin',
    ])
    expect(html).not.toContain('<dialog')
    const withNeeds = renderToStaticMarkup(
      <DofusBar
        view={{ bar, needs: { title: 'Necesitarás en total', groups: [] }, stops: [], egg }}
      />,
    )
    expect(withNeeds).toContain('<dialog')
    expect(text(withNeeds)).toContain('Necesitarás en total')
  })
})
