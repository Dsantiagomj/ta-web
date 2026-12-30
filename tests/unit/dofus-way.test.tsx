// @vitest-environment happy-dom
import { act } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { followWay } from '@/components/dofus/quest-way'
import { QuestWay, QuestWayBar, QuestWayCrumbs } from '@/components/dofus/QuestWay'
import { startQuestWayProgress } from '@/components/dofus/quest-way-progress'
import { recordWay } from '@/components/dofus/way-record'
import { QuestEnd } from '@/components/game/QuestEnd'
import { PROGRESS_EVENT, PROGRESS_KEY } from '@/lib/browser-storage/keys'
import { readKey, writeKey } from '@/lib/browser-storage/storage'
import { writeCharacters } from '@/lib/checklists/progress/character'
import { emptyProgress } from '@/lib/checklists/progress/store'
import { dofusWayKey, type DofusWay } from '@/lib/dofus-guides/way'
import { wayScript } from '@/lib/dofus-guides/way-script'

// La misión por dentro del camino de un Dofus (DESIGN.md, Quest inside a Dofus path): la guía apunta su
// camino, y la misión que se abre desde ella enseña la barra, las migas y el final de ese camino.

const row = (id: string, name: string, extra = '') =>
  `<li id="${id}" class="dquest" data-scene="1" data-q="7"><span class="dquest__npc"><img src="/n/${id}.webp"></span>
   <span class="dquest__t"><span class="dquest__name">${name}</span><small>Nivel 5</small></span>${extra}</li>`
const guide = `<main class="dguide" style="--egg:#aabbcc">
  <div class="dback__place"><img srcset="/lugar-800.avif 800w, /lugar.avif 1600w" src="/lugar.avif"></div>
  <div class="dback__egg"><img src="/huevo-grande.webp"></div>
  <h1 class="darr__n">Dofus Plateado</h1>
  <ul class="dprep__list"><li class="dprep__quest"><a href="/previa">La previa</a></li></ul>
  <section class="dstop" id="p1"><h2 class="dstop__t">Al partir</h2><ol>
    ${row('m1', '<a href="/uno">Uno</a>')}${row('m2', '<a href="/dos-a">Dos A</a> - <a href="/dos-b">Dos B</a>')}
  </ol></section>
  <section class="dstop" id="p2"><h2 class="dstop__t">Nadie nace enseñado</h2><ol>
    <li id="m3" class="dquest" data-link=""><span class="dquest__name"><a href="/un-logro">Un logro</a></span></li>
    <li id="m4" class="dquest"><span class="dquest__npc dquest__npc--icon"><img src="/libro.webp"></span>
      <span class="dquest__t"><span class="dquest__name">Cuatro</span><small>Sin guía todavía</small></span></li>
    ${row('m5', '<a href="/cinco">Cinco</a>')}
  </ol></section>
  <nav class="dbar"><ol class="dbar__stops">
    <li><a class="dbar__start" href="#contenido"></a></li>
    <li><a href="#p1" title="Al partir"></a></li><li><a href="#p2" title="Nadie nace enseñado"></a></li>
    <li><a class="dbar__egg" href="#fin"><img src="/huevo.webp"></a></li>
  </ol></nav></main>`

const quest = (id: string, stop: string, title: string, hrefs: string[], extra = {}) => ({
  id,
  stop,
  title,
  hrefs,
  meta: 'Nivel 5',
  scene: 1,
  giver: `/n/${id}.webp`,
  marks: '7',
  ...extra,
})
const way: DofusWay = {
  slug: 'dofus-plateado',
  name: 'Dofus Plateado',
  color: '#aabbcc',
  egg: '/huevo.webp',
  art: '/huevo-grande.webp',
  place: '/lugar-800.avif 800w, /lugar.avif 1600w',
  scenes: ['/a-800.avif 800w', '/b-800.avif 800w, /b-1600.avif 1600w'],
  stops: [
    { id: 'p1', name: 'Al partir' },
    { id: 'p2', name: 'Nadie nace enseñado' },
  ],
  quests: [
    quest('m1', 'p1', 'Uno', ['/uno']),
    quest('m2', 'p1', 'Dos A - Dos B', ['/dos-a', '/dos-b']),
    {
      id: 'm4',
      stop: 'p2',
      title: 'Cuatro',
      hrefs: [],
      meta: 'Sin guía todavía',
    },
    quest('m5', 'p2', 'Cinco', ['/cinco']),
  ],
  before: ['/previa'],
}

const page = (
  <div>
    <QuestWayBar />
    <main id="contenido" className="quest">
      <QuestWayCrumbs />
      <h1 className="qhead__title">Una misión</h1>
      <QuestWay />
      <QuestEnd
        id={5}
        ending={{
          next: { kind: 'quest', card: { title: 'La del juego', href: '/del-juego', level: 9 } },
          giver: { src: '/otro.webp', width: 10, height: 10 },
        }}
      />
    </main>
  </div>
)

const html = document.documentElement
let control: AbortController
let root: Root | undefined

/** Abre `path` como si se llegara de `from`, con su script. */
function open(path: string, from = '', type = 'navigate') {
  window.history.replaceState(null, '', path)
  document.body.innerHTML = `<div id="web">${renderToString(page)}</div>`
  vi.stubGlobal('navigation', {
    activation: { from: from ? { url: new URL(from, location.href).href } : null },
  })
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([
    { type } as unknown as PerformanceEntry,
  ])
  new Function(wayScript)()
}
const bar = () => document.querySelector<HTMLElement>('.dbar--quest')!
const links = (selector: string) =>
  [...document.querySelectorAll<HTMLAnchorElement>(selector)].map((a) => [
    a.getAttribute('href'),
    a.textContent!.trim(),
  ])
const text = (selector: string) => document.querySelector(selector)?.textContent

beforeEach(() => {
  control = new AbortController()
  const add = window.addEventListener.bind(window)
  vi.spyOn(window, 'addEventListener').mockImplementation(((
    type: string,
    run: EventListener,
    options?: AddEventListenerOptions | boolean,
  ) => {
    const own = typeof options === 'object' ? options : { capture: options }
    add(type, run, { signal: control.signal, ...own })
  }) as typeof window.addEventListener)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  writeKey(sessionStorage, dofusWayKey, way)
})
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  root = undefined
  control.abort()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  delete html.dataset.dofus
  sessionStorage.clear()
  document.body.innerHTML = ''
  document.head.innerHTML = ''
  window.history.replaceState(null, '', '/')
})

describe('la guía apunta su camino', () => {
  it('las paradas, las misiones con su guía o sin ella y los prerrequisitos', () => {
    sessionStorage.clear()
    window.history.replaceState(null, '', '/dofus-plateado')
    document.body.innerHTML = guide
    recordWay(document.querySelector<HTMLElement>('.dguide')!, way.scenes)
    expect(readKey(sessionStorage, dofusWayKey)).toEqual(way)
  })

  it('lo que no se entiende vale como nada', () => {
    sessionStorage.setItem(dofusWayKey.name, '{"slug":3}')
    expect(readKey(sessionStorage, dofusWayKey)).toBeNull()
  })
})

describe('la misión que se abre desde la guía', () => {
  it('trae la barra, con la parada en la que está abierta en sus misiones', () => {
    open('/dos-b', '/dofus-plateado')
    expect(html.dataset.dofus).toBe('dofus-plateado')
    expect(bar().getAttribute('aria-label')).toBe('El camino del Dofus Plateado')
    expect(bar().style.getPropertyValue('--egg')).toBe('#aabbcc')
    expect(links('.dbar__back')).toEqual([['/dofus-plateado#m2', 'Dofus Plateado']])
    expect(links('.dbar__stops a')).toEqual([
      ['/dofus-plateado', 'El comienzo'],
      ['/dofus-plateado#p1', '1Al partir'],
      ['/uno', 'Uno'],
      ['/dos-b', 'Dos A - Dos B'],
      ['/dofus-plateado#p2', '2Nadie nace enseñado'],
      ['/dofus-plateado#fin', 'El final del camino'],
    ])
    const here = document.querySelectorAll('.dbar__stops [aria-current="page"]')
    expect([...here].map((a) => a.getAttribute('href'))).toEqual(['/dos-b'])
  })

  it('las migas dicen por dónde se vino', () => {
    open('/cinco', '/dofus-plateado')
    expect(links('.crumbs--way a')).toEqual([
      ['/guias-dofus', 'Guías de Dofus'],
      ['/dofus-plateado', 'Dofus Plateado'],
      ['/dofus-plateado#m5', 'Nadie nace enseñado'],
    ])
  })

  it('con una sola parada, los puntos son sus misiones', () => {
    const quests = way.quests.map((one) => ({ ...one, stop: 'p1' }))
    const stops = quests.map(({ id, title }) => ({ id, name: title }))
    writeKey(sessionStorage, dofusWayKey, { ...way, quests, stops })
    open('/uno', '/dofus-plateado')
    expect(links('.dbar__stops a').map(([href]) => href)).toEqual([
      '/dofus-plateado',
      '/uno',
      '/dos-a',
      '/dofus-plateado#m4',
      '/cinco',
      '/dofus-plateado#fin',
    ])
    expect(links('.crumbs--way a')).toEqual([
      ['/guias-dofus', 'Guías de Dofus'],
      ['/dofus-plateado#m1', 'Dofus Plateado'],
    ])
  })

  it('un prerrequisito vuelve al principio de la guía', () => {
    open('/previa', '/dofus-plateado')
    expect(links('.dbar__back')).toEqual([['/dofus-plateado', 'Dofus Plateado']])
    expect(document.querySelector('.dbar__start')!.getAttribute('aria-current')).toBe('page')
  })

  it.each([
    ['de otra misión del camino', '/uno', 'navigate'],
    ['al recargar', '', 'reload'],
    ['al volver con la flecha', '/otra', 'back_forward'],
  ])('sigue en el camino %s', (_, from, type) => {
    open('/cinco', from, type)
    expect(html.dataset.dofus).toBe('dofus-plateado')
  })

  it.each([
    ['se abre desde otra página', '/cinco', '/metalogros'],
    ['no es de ese camino', '/otra', '/dofus-plateado'],
    ['se abre sola', '/cinco', ''],
  ])('se queda como siempre si %s', (_, path, from) => {
    open(path, from)
    expect(html.dataset.dofus).toBeUndefined()
    expect(bar().innerHTML).toBe('')
    expect(text('.crumbs--way')).toBe('')
  })

  it('lo que Torre escribe entra como texto, no como HTML', () => {
    writeKey(sessionStorage, dofusWayKey, { ...way, name: '<img src=x>' })
    open('/uno', '/dofus-plateado')
    expect(bar().querySelector('.dbar__back span')!.innerHTML).toBe('&lt;img src=x&gt;')
  })

  it('React la hidrata sin avisos ni tocar lo que puso el script', async () => {
    const problems = vi.spyOn(console, 'error').mockImplementation(() => {})
    open('/uno', '/dofus-plateado')
    await act(async () => {
      root = hydrateRoot(document.getElementById('web')!, page)
    })
    expect(links('.dbar__back')).toHaveLength(1)
    expect(links('.crumbs--way a')).toHaveLength(3)
    expect(problems).not.toHaveBeenCalled()
  })
})

describe('el final sigue el camino', () => {
  const end = () => ({
    href: document.querySelector('.fin__next')!.getAttribute('href'),
    kicker: text('.fin__kicker'),
    title: text('.fin__title'),
    meta: text('.fin__meta'),
    go: text('.fin__go'),
  })

  it('con la misión que sigue, su lugar y quien la da', () => {
    open('/uno', '/dofus-plateado')
    followWay()
    expect(end()).toEqual({
      href: '/dos-a',
      kicker: 'Sigue el camino del Dofus Plateado',
      title: 'Dos A - Dos B',
      meta: 'Nivel 5.',
      go: 'Seguir con la misión',
    })
    expect(document.querySelector('.fin__go svg')).not.toBeNull()
    expect(document.querySelector<HTMLImageElement>('.fin__land img')!.srcset).toBe(way.scenes[1])
    expect(document.querySelector('.fin__giver img')!.getAttribute('src')).toBe('/n/m2.webp')
  })

  it('una fila con dos guías lleva de la primera a la segunda', () => {
    open('/dos-a', '/dofus-plateado')
    followWay()
    expect(end()).toEqual({
      href: '/dos-b',
      kicker: 'Sigue el camino del Dofus Plateado',
      title: 'Dos B',
      meta: 'Nivel 5.',
      go: 'Seguir con la misión',
    })
  })

  it('al cambiar de parada dice qué logro empieza; una sin guía se ve en el camino', () => {
    open('/dos-b', '/dofus-plateado')
    followWay()
    expect(end()).toEqual({
      href: '/dofus-plateado#m4',
      kicker: 'Sigue el camino del Dofus Plateado',
      title: 'Cuatro',
      meta: 'Sin guía todavía. Empieza «Nadie nace enseñado».',
      go: 'Ver el camino',
    })
    expect(document.querySelector('.fin__giver')).toBeNull()
    expect(document.querySelector<HTMLImageElement>('.fin__land img')!.srcset).toBe(way.place)
  })

  it('tras la última, el huevo', () => {
    open('/cinco', '/dofus-plateado')
    followWay()
    expect(end()).toEqual({
      href: '/dofus-plateado#fin',
      kicker: 'Al final del camino',
      title: 'Tu Dofus Plateado',
      meta: 'Era la última misión.',
      go: 'Ver el final',
    })
    expect(document.querySelector('.fin__giver--egg img')!.getAttribute('src')).toBe(way.art)
  })

  it('un prerrequisito lleva a la primera del camino', () => {
    open('/previa', '/dofus-plateado')
    followWay()
    expect(end()).toMatchObject({
      href: '/uno',
      kicker: 'Empieza el camino del Dofus Plateado',
      meta: 'Nivel 5.',
    })
  })

  it('una misión que no tenía siguiente la gana', () => {
    open('/uno', '/dofus-plateado')
    document.querySelector('.fin__next')!.remove()
    document.querySelector('.fin')!.setAttribute('data-only-done', '')
    followWay()
    expect(end().title).toBe('Dos A - Dos B')
    expect(document.querySelector('.fin')!.hasAttribute('data-only-done')).toBe(false)
  })

  it('fuera del camino no cambia nada', () => {
    open('/uno')
    followWay()
    expect(end().title).toBe('La del juego')
  })
})

describe('con Premium', () => {
  it('la barra marca lo hecho por quien juega', async () => {
    writeCharacters(localStorage, {
      v: 1,
      active: 'lin',
      list: [{ id: 'lin', name: 'Lin', server: 'Tal Kasha', head: '/lin.webp', readOnly: false }],
    })
    localStorage.setItem(
      PROGRESS_KEY,
      JSON.stringify({ ...emptyProgress(), quests: { 1: { o: 'done', at: 1 } } }),
    )
    const [one, two, ...rest] = way.quests
    const quests = [{ ...one!, marks: '1' }, { ...two!, marks: '2' }, ...rest]
    writeKey(sessionStorage, dofusWayKey, { ...way, quests })
    open('/uno', '/dofus-plateado')
    const stop = startQuestWayProgress()
    const done = () => links('.dbar--quest [data-done]').map(([, name]) => name)
    expect(done()).toEqual(['Uno'])
    localStorage.setItem(
      PROGRESS_KEY,
      JSON.stringify({
        ...emptyProgress(),
        quests: { 1: { o: 'done', at: 1 }, 2: { o: 'done', at: 1 } },
      }),
    )
    window.dispatchEvent(new Event(PROGRESS_EVENT))
    expect(done()).toEqual(['1Al partir', 'Uno', 'Dos A - Dos B'])
    stop()
    localStorage.clear()
  })
})
