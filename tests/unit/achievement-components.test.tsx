// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
  AchievementCounts,
  AchievementGoals,
  AchievementNotes,
  AchievementRewards,
} from '@/components/achievement/page/AchievementAside'
import { AchievementMap } from '@/components/achievement/page/AchievementMap'
import { AchievementNeedList } from '@/components/achievement/page/AchievementNeedList'
import { AchievementQuestList } from '@/components/achievement/page/AchievementQuestList'
import { AchievementTop } from '@/components/achievement/page/AchievementTop'
import type { ImageAsset } from '@/components/ui/types'
import { achievementMap, type MapQuest } from '@/lib/achievements/achievement-map'
import type {
  AchievementNeeds,
  AchievementPageView,
  PageQuest,
  QuestPath,
} from '@/lib/achievements/page'
import type { RichTextState } from '@/lib/guides/page'

// Las piezas de la página de un logro (docs/agents/design/achievements-dofus.md, Achievement page):
// lo que pinta el servidor, sin JavaScript.

const icon: ImageAsset = { src: '/i.webp', width: 64, height: 64 }
const none: AchievementNeeds = { items: [], tasks: [], others: [] }

const draw = (node: React.ReactNode) => {
  const box = document.createElement('div')
  box.innerHTML = renderToStaticMarkup(node)
  return box
}
const text = (element: Element | null | undefined) =>
  (element?.textContent ?? '').replace(/\s+/g, ' ').trim()

const quests: PageQuest[] = [
  {
    index: 0,
    position: 1,
    title: 'Esto hace aguas',
    href: '/esto-hace-aguas',
    level: 15,
    who: 'Hupe Esse',
    coordinates: { x: 7, y: -19 },
    questIds: [1976],
    needs: { ...none, items: [{ item: { name: 'Ginseng', icon }, quantity: 3 }] },
  },
  { index: 1, position: 2, title: 'El cazador cazado', level: 20 },
]
const paths: QuestPath[] = [
  {
    name: 'Traidor',
    meta: [],
    quests: [{ index: 2, position: 3, path: 0, title: 'Info', href: '/info', questIds: [7, 8] }],
    needs: { ...none, tasks: [{ quantity: 2, label: 'Combates (solo)', kind: 'combat' }] },
  },
  {
    name: 'No traidor',
    meta: [],
    quests: [{ index: 3, position: 3, path: 1, title: 'Emisario', href: '/emisario' }],
    needs: none,
  },
]
const all = [...quests, ...paths.flatMap((path) => path.quests)]

const view = (over: Partial<AchievementPageView> = {}): AchievementPageView => ({
  title: 'La ocasión hace al ladrón',
  meta: ['2 misiones', 'Niveles 15 a 20', '10 puntos'],
  facts: { prerequisites: [], rewards: { items: [], notes: [] } },
  needs: none,
  quests,
  start: { name: 'Hupe Esse', coordinates: { x: 7, y: -19 }, sole: false },
  map: null,
  paths: [],
  objectives: null,
  chain: null,
  countsFor: [],
  breadcrumb: {
    parents: [{ name: 'Metalogros', href: '/metalogros' }],
    jsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [] },
  },
  ...over,
})

describe('la cabecera de un logro (AchievementTop)', () => {
  it('dice con quién se empieza, con sus coordenadas, y empieza por la primera misión', () => {
    const top = draw(<AchievementTop view={view()} needsId="necesitas" />)
    expect(top.querySelector('h1')?.textContent).toBe('La ocasión hace al ladrón')
    expect(text(top.querySelector('.lo__meta'))).toBe('2 misiones - Niveles 15 a 20 - 10 puntos')
    expect(text(top.querySelector('.lo__start'))).toBe('Empieza con Hupe Esse [7,-19]')
    expect(top.querySelector('.coord')?.getAttribute('data-copy')).toBe('/travel 7,-19')
    expect(top.querySelector('.lo__go')?.getAttribute('href')).toBe('/esto-hace-aguas')
    expect(top.querySelector('.lo__see')?.getAttribute('href')).toBe('#necesitas')
  })

  it('si las da todas la misma persona lo dice, y sin nombre dice dónde', () => {
    const sole = view({ start: { name: 'Dalia Fraga', sole: true } })
    expect(text(draw(<AchievementTop view={sole} />).querySelector('.lo__start'))).toBe(
      'Todas te las da Dalia Fraga',
    )
    const nobody = view({ start: { coordinates: { x: 1, y: 2 }, sole: false } })
    expect(text(draw(<AchievementTop view={nobody} />).querySelector('.lo__start'))).toBe(
      'Empieza en [1,2]',
    )
  })

  it('las misiones de antes van en una frase, cada una con su enlace y su marca', () => {
    const line = (label: string, questId?: number) => ({
      label,
      href: `/${label.toLowerCase()}`,
      quest: true,
      questId,
    })
    const before = (labels: string[]) =>
      draw(
        <AchievementTop
          view={view({
            facts: {
              prerequisites: labels.map((label) => line(label, 5)),
              rewards: { items: [], notes: [] },
            },
          })}
        />,
      ).querySelector('.lo__before')
    expect(text(before(['Uno']))).toBe('Antes tienes que hacer Uno.')
    expect(text(before(['Uno', 'Dos', 'Tres']))).toBe('Antes tienes que hacer Uno, Dos y Tres.')
    // «y» pasa a «e» delante de una i, y no delante de un diptongo.
    expect(text(before(['Uno', 'Ira']))).toBe('Antes tienes que hacer Uno e Ira.')
    expect(text(before(['Uno', 'Hielo']))).toBe('Antes tienes que hacer Uno y Hielo.')
    expect(before(['Uno'])?.querySelector('[data-q="5"] a')?.getAttribute('href')).toBe('/uno')
    expect(before([])).toBeNull()
  })

  it('lo que no son misiones no dice «tienes que hacer»', () => {
    const facts = {
      prerequisites: [{ label: 'Nivel 200', quest: false }],
      rewards: { items: [], notes: [] },
    }
    const top = draw(<AchievementTop view={view({ facts })} />)
    expect(text(top.querySelector('.lo__before'))).toBe('Antes necesitas: Nivel 200.')
  })

  it('sin guías publicadas ni nada que reunir, sin botones', () => {
    const top = draw(<AchievementTop view={view({ quests: [quests[1]!], start: null })} />)
    expect(top.querySelector('.lo__acts')).toBeNull()
    expect(top.querySelector('.lo__start')).toBeNull()
  })
})

describe('las misiones de un logro (AchievementQuestList)', () => {
  it('en orden, con su nivel, quién la da y dónde; la que no tiene guía no es un enlace', () => {
    const list = draw(<AchievementQuestList quests={quests} paths={[]} />)
    expect(list.querySelector('h2')?.textContent).toBe('Las misiones')
    const [first, second] = list.querySelectorAll('li')
    expect(first!.id).toBe('mision-1')
    expect(first!.getAttribute('data-q')).toBe('1976')
    expect(first!.querySelector('h3 a')?.getAttribute('href')).toBe('/esto-hace-aguas')
    expect([...first!.querySelectorAll('p > span')].map(text)).toEqual([
      'Nivel 15',
      'Hupe Esse',
      '[7,-19]',
    ])
    expect(second!.querySelector('a')).toBeNull()
    expect(second!.hasAttribute('data-q')).toBe(false)
    expect(list.querySelector('fieldset')).toBeNull()
  })

  it('con una sola lo dice en singular, y sin ninguna no se pinta', () => {
    const one = draw(<AchievementQuestList quests={[quests[0]!]} paths={[]} />)
    expect(one.querySelector('h2')?.textContent).toBe('La misión')
    expect(draw(<AchievementQuestList quests={[]} paths={[]} />).innerHTML).toBe('')
  })

  it('con vías, el selector va tras las comunes y cada vía sigue la numeración', () => {
    const list = draw(<AchievementQuestList quests={quests} paths={paths} />)
    expect(list.querySelector('legend')?.textContent).toBe('Desde la misión 3 hay dos caminos')
    const radios = [...list.querySelectorAll('input')]
    expect(radios.map((radio) => radio.checked)).toEqual([true, false])
    expect([...list.querySelectorAll('label')].map(text)).toEqual(['Traidor', 'No traidor'])
    expect([...list.querySelectorAll('ol')].map((ol) => ol.start)).toEqual([1, 3, 3])
    expect([...list.querySelectorAll('li')].map((li) => li.dataset.path)).toEqual([
      undefined,
      undefined,
      '0',
      '1',
    ])
  })

  it('en un logro de alineamiento cada vía es una ciudad, con su escudo y sus números', () => {
    const way = (name: string, city: 'bonta' | 'brakmar', path: number): QuestPath => ({
      name,
      city,
      meta: [],
      needs: none,
      quests: [54, 55, 55].map((position, at) => ({
        index: path * 3 + at,
        position,
        path,
        title: `${name} ${at}`,
      })),
    })
    const asks = 'Este logro pide alcanzar el nivel 60 de un alineamiento.'
    const cities = [way('Bonta', 'bonta', 0), way('Brakmar', 'brakmar', 1)]
    const list = draw(<AchievementQuestList quests={[]} paths={cities} asks={asks} />)
    expect([...list.querySelectorAll('h2 [data-path]')].map(text)).toEqual([
      'Las misiones de Bonta',
      'Las misiones de Brakmar',
    ])
    expect(text(list.querySelector('.lo__asks'))).toBe(asks)
    expect(text(list.querySelector('legend'))).toBe('Elige tu ciudad')
    expect([...list.querySelectorAll('.lo-seg img')].map((img) => img.getAttribute('src'))).toEqual(
      ['/img/game/ciudades/bonta.webp', '/img/game/ciudades/brakmar.webp'],
    )
    const rows = [...list.querySelectorAll('li[data-path="0"]')]
    expect(rows.map((row) => row.getAttribute('value'))).toEqual(['54', '55', '55'])
  })

  it('de las órdenes basta con la tuya: cada fila dice cuál es', () => {
    const order = (name: string, city: 'bonta' | 'brakmar', path: number): QuestPath => ({
      name,
      city,
      choice: true,
      meta: [],
      needs: none,
      quests: [{ index: path, position: 1, path, title: name, order: 'Orden del Ojo Atento' }],
    })
    const orders = [order('Bonta', 'bonta', 0), order('Brakmar', 'brakmar', 1)]
    const list = draw(<AchievementQuestList quests={[]} paths={orders} asks="Pide un rango." />)
    expect(text(list.querySelector('h2 [data-path]'))).toBe('Las órdenes de Bonta')
    expect(text(list.querySelector('.lo__asks'))).toBe('Pide un rango. Haz solo la de tu orden.')
    expect(text(list.querySelector('.lo-quest p'))).toBe('Orden del Ojo Atento')
  })

  it('un logro que se divide desde el principio no habla de una misión 1', () => {
    const list = draw(<AchievementQuestList quests={[]} paths={paths} />)
    expect(list.querySelector('legend')?.textContent).toBe('Hay dos caminos')
  })
})

describe('lo que necesitas (AchievementNeedList)', () => {
  const needs: AchievementNeeds = {
    items: [
      { item: { name: 'Ginseng', icon }, quantity: 1200, detail: 'para el elixir' },
      { item: { name: 'Kama de hielo' }, quantity: 25, quest: true },
    ],
    tasks: [
      { quantity: 1, label: 'Mazmorra de los jalatós', kind: 'dungeon', boss: icon },
      { quantity: 3, label: 'Combates (solo)', kind: 'combat' },
    ],
    others: [{ label: 'Seis pies bajo tierra', href: '/seis-pies' }],
    kamas: { quantity: 10000, by: [{ quest: 0, quantity: 10000 }] },
  }

  it('todo junto, en sus grupos: el objeto copia su nombre y el de misión no', () => {
    const list = draw(<AchievementNeedList id="n" needs={needs} quests={quests} paths={[]} />)
    expect(list.querySelector('section')?.id).toBe('n')
    expect([...list.querySelectorAll('h3')].map(text)).toEqual([
      'Objetos',
      'Combates y mazmorras',
      'Además',
    ])
    expect([...list.querySelectorAll('li')].map(text)).toEqual([
      '1 200 × Ginseng (para el elixir)',
      '25 × Kama de hielo',
      '10 000 kamas',
      '1 × Mazmorra de los jalatós',
      '3 × Combates (solo)',
      'Seis pies bajo tierra',
    ])
    expect([...list.querySelectorAll('[data-copy]')].map((one) => text(one))).toEqual(['Ginseng'])
    // Una sola misión pide algo: no hay dos maneras de verlo.
    expect(list.querySelector('fieldset')).toBeNull()
  })

  it('misión por misión, con su nombre: su número no se lee como una cantidad', () => {
    const asking = [quests[0]!, { ...quests[1]!, needs: { ...none, others: [{ label: 'Pala' }] } }]
    const list = draw(<AchievementNeedList id="n" needs={needs} quests={asking} paths={[]} />)
    expect([...list.querySelectorAll('label')].map(text)).toEqual(['Todo junto', 'Por misión'])
    const [first, second] = list.querySelectorAll('[data-view="mision"] .lo-need')
    expect(first!.querySelector('h3 a')?.getAttribute('href')).toBe('/esto-hace-aguas')
    expect(text(first!.querySelector('p'))).toBe('Misión 1')
    expect(text(first!.querySelector('li'))).toBe('3 × Ginseng')
    expect(second!.querySelector('h3 a')).toBeNull()
  })

  it('con vías, el total de cada una; la que no pide nada lo dice', () => {
    const list = draw(<AchievementNeedList id="n" needs={none} quests={all} paths={paths} />)
    const [first, second] = list.querySelectorAll('[data-view="junto"] > *')
    expect(first!.getAttribute('data-path')).toBe('0')
    expect(text(first!.querySelector('li'))).toBe('2 × Combates (solo)')
    expect(second!.getAttribute('data-path')).toBe('1')
    expect(text(second)).toBe('Por este camino no necesitas nada.')
  })

  it('sin nada que reunir, no se pinta', () => {
    expect(
      draw(<AchievementNeedList id="n" needs={none} quests={quests} paths={[]} />).innerHTML,
    ).toBe('')
  })
})

describe('el mapa de un logro (AchievementMap)', () => {
  const at = (x: number, y: number, title: string, path?: number): MapQuest => ({
    title,
    quest: { id: x, startPositions: [{ x, y, subAreaId: 1 }], stages: [] } as never,
    path,
    giver: { name: `Quien da ${title}`, image: icon },
  })
  const areas = new Map([[1, { name: 'Astrub', worldId: 1 }]])
  const map = achievementMap(
    [at(1, -20, 'uno'), at(4, -18, 'dos'), at(6, -14, 'tres', 0), at(-3, -10, 'cuatro', 1)],
    areas,
  )
  const drawn = (over: object = {}) =>
    draw(
      <AchievementMap
        slug="un-logro"
        map={map}
        quests={all}
        media="https://media.example"
        {...over}
      />,
    )

  it('quien espera en cada sitio lleva a su misión, fuera del tabulador y del lector', () => {
    const box = drawn()
    expect(box.querySelector('.lo__map')?.getAttribute('aria-hidden')).toBe('true')
    const names = [...box.querySelectorAll('.lo-pin__name')].map(text).sort()
    expect(names).toEqual(['Quien da cuatro', 'Quien da dos', 'Quien da tres', 'Quien da uno'])
    const links = [...box.querySelectorAll('a')]
    expect(links.length).toBe(8)
    expect(links.every((link) => link.tabIndex === -1)).toBe(true)
    expect(
      [...box.querySelectorAll('.lo-pin__n')].map((one) => one.getAttribute('href')).sort(),
    ).toEqual(['#mision-1', '#mision-2', '#mision-3', '#mision-4'])
  })

  it('cuatro seguidas del mismo sitio van en un solo número, que lleva a la primera', () => {
    const same = [1, 2, 3, 4].map(() => at(1, -20, 'todas'))
    const box = drawn({ map: achievementMap(same, areas) })
    const numbers = [...box.querySelectorAll('.lo-pin__n')]
    expect(numbers.map(text)).toEqual([`${all[0]!.position}-${all[3]!.position}`])
    expect(numbers[0]!.getAttribute('href')).toBe('#mision-1')
    expect(numbers[0]!.hasAttribute('data-i')).toBe(false)
  })

  it('lo de una vía lleva su marca: la figura, su número y su tramo', () => {
    const box = drawn()
    const marks = (css: string) =>
      [...box.querySelectorAll(css)].map((one) => one.getAttribute('data-path')).filter(Boolean)
    expect(marks('.lo-pin').sort()).toEqual(['0', '1'])
    expect(marks('.lo-pin__n').sort()).toEqual(['0', '1'])
    expect(marks('.lo__legs g').sort()).toEqual(['0', '1'])
  })

  it('sin dominio de archivos no pide teselas y se queda con el dibujo grande del repo', () => {
    expect(drawn().querySelectorAll('.lo__tile').length).toBeGreaterThan(0)
    const local = drawn({ media: '' })
    expect(local.querySelectorAll('.lo__tile')).toHaveLength(0)
    expect(local.querySelector('.lo__base')?.hasAttribute('srcset')).toBe(true)
  })

  it('sin mapa, el paisaje de su zona; sin nada, nada', () => {
    const scene = drawn({ map: null, scene: icon })
    expect(scene.querySelector('.lo__scene img')).not.toBeNull()
    expect(scene.querySelector('.lo-pin')).toBeNull()
    expect(drawn({ map: null, scene: null }).innerHTML).toBe('')
  })
})

describe('lo que va al lado (AchievementAside)', () => {
  const prose = (...children: object[]) => ({ root: { children } }) as unknown as RichTextState
  const paragraph = (words: string) => ({
    type: 'paragraph',
    children: [{ type: 'text', text: words, format: 0 }],
  })
  const video = {
    type: 'block',
    fields: {
      blockType: 'proseVideo',
      url: 'https://www.youtube.com/watch?v=abcdefghijk',
      title: 'Guía',
    },
  }

  it('el texto con el vídeo va primero y da nombre a la parte', () => {
    const notes = draw(<AchievementNotes texts={[prose(paragraph('Aviso')), prose(video)]} />)
    expect(notes.querySelector('h2')?.textContent).toBe('La guía en vídeo')
    const [first, second] = notes.querySelectorAll('.guide-body')
    expect(first!.querySelector('.video')).not.toBeNull()
    expect(text(second)).toBe('Aviso')
  })

  it('sin vídeo son los avisos de Torre, y sin texto no se pinta', () => {
    const notes = draw(<AchievementNotes texts={[prose(paragraph('Aviso')), null]} />)
    expect(notes.querySelector('h2')?.textContent).toBe('Torre te avisa')
    expect(draw(<AchievementNotes texts={[null, undefined]} />).innerHTML).toBe('')
  })

  it('las recompensas, todas a la vista y sin copiar', () => {
    const rewards = {
      xp: { max: 5000 },
      items: [{ item: { name: 'Dofus Esmeralda', icon }, quantity: 1, href: '/dofus-esmeralda' }],
      notes: [],
    }
    const box = draw(<AchievementRewards rewards={rewards} />)
    expect([...box.querySelectorAll('li')].map(text)).toEqual(['5 000 XP', '1 × Dofus Esmeralda'])
    expect(box.querySelector('[data-copy], button')).toBeNull()
    expect(draw(<AchievementRewards rewards={{ items: [], notes: [] }} />).innerHTML).toBe('')
  })

  it('«Cuenta para» dice cuántos logros pide y sus puntos', () => {
    const box = draw(
      <AchievementCounts
        countsFor={[
          { name: 'Un héroe', achievements: 7, points: 20 },
          { name: 'Otro', achievements: 3 },
        ]}
      />,
    )
    expect([...box.querySelectorAll('small')].map(text)).toEqual([
      'Pide 7 logros. 20 puntos.',
      'Pide 3 logros.',
    ])
    expect(draw(<AchievementCounts countsFor={[]} />).innerHTML).toBe('')
  })

  it('un logro sin misiones dice lo que pide', () => {
    const box = draw(
      <AchievementGoals objectives={{ description: 'Llega lejos.', items: ['Rango 3'] }} />,
    )
    expect(box.querySelector('h2')?.textContent).toBe('Lo que pide el logro')
    expect(text(box.querySelector('p'))).toBe('Llega lejos.')
    expect([...box.querySelectorAll('li')].map(text)).toEqual(['Rango 3'])
  })
})
