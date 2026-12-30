// @vitest-environment happy-dom
import { act } from 'react'
import { hydrateRoot, type Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DofusIndex } from '@/components/dofus/DofusIndex'
import type { DofusIndexView, IndexDofus } from '@/lib/dofus-guides/index-view'
import { dofusPlace } from '@/lib/dofus-guides/places'
import { ARRIVAL_PLACE_ID, TRAVEL_ATTRIBUTE } from '@/lib/dofus-guides/travel'
import { travelScript } from '@/lib/dofus-guides/travel-script'

// El viaje entre el índice y la guía de un Dofus (travel-script.ts): qué pieza de cada página lleva cada
// nombre. Cómo se mueven solo se ve en un navegador; aquí va lo que se decide.

const dofus = (slug: string, name: string, extra: Partial<IndexDofus> = {}): IndexDofus => ({
  name,
  slug,
  href: `/${slug}`,
  work: `Trabajo de ${name}`,
  place: dofusPlace(slug),
  search: slug,
  steps: { title: 'X', steps: [{ name: `Paso de ${name}`, href: `/${slug}#m1` }], more: 0 },
  ...extra,
})
const view: DofusIndexView = {
  dofus: [
    dofus('dofus-vulbis', 'Dofus Vulbis', { color: '#5a4fcf' }),
    dofus('dofus-ocre', 'Dofus Ocre', { color: '#c80' }),
  ],
  soon: [],
  filters: [],
  featured: 0,
  shared: [],
}
const indexPage = <DofusIndex view={view} intro={null} />
const guide = `<main class="dguide">
  <div class="dback__stage"><div class="dback__egg"></div></div>
  <div class="dguide__in">
    <div class="darr__id"><h1 class="darr__n"></h1></div><div class="darr__side"></div>
    <div class="dend__scene"><i class="dend__egg"></i></div>
    <div class="deggs"><a href="/dofus-vulbis"></a><a href="/dofus-ocre"></a></div>
  </div>
  <nav class="dbar"></nav>
</main>`

const OCRE = '.dgal__cell > a[href="/dofus-ocre"]'

const boxes = new Map<string, number>()
let control: AbortController
let root: Root | undefined

/** Pone la página como si se llegara de `from`, con su script. */
function open(html: string, from = '') {
  document.body.innerHTML = `<div>${html}</div>`
  vi.stubGlobal('navigation', {
    activation: {
      navigationType: 'push',
      from: from ? { url: new URL(from, location.href).href } : null,
    },
  })
  new Function(travelScript)()
}
const transition = () => {
  let finish = () => {}
  const finished = new Promise<void>((resolve) => (finish = resolve))
  return { finish, viewTransition: { finished } }
}
const swap = (to: string) =>
  window.dispatchEvent(
    Object.assign(new Event('pageswap'), {
      ...transition(),
      activation: { entry: { url: new URL(to, location.href).href } },
    }),
  )
const reveal = () => {
  const { finish, viewTransition } = transition()
  window.dispatchEvent(Object.assign(new Event('pagereveal'), { viewTransition }))
  return finish
}
/** «selector → nombre» de lo que viaja, de la hoja del script. */
const names = () => {
  const css = [...document.head.querySelectorAll('style')].map((el) => el.textContent).join('')
  const rules = [...css.matchAll(/([^{}]+)\{view-transition-name:([^}]+)\}/g)]
  return Object.fromEntries(rules.map(([, selector, name]) => [selector, name]))
}
const scene = () => document.querySelector<HTMLElement>('.dscene')!

beforeEach(() => {
  boxes.clear()
  control = new AbortController()
  // Cada prueba es otra página: sus eventos se quitan al acabar.
  const add = window.addEventListener.bind(window)
  vi.spyOn(window, 'addEventListener').mockImplementation(((
    type: string,
    run: EventListener,
    options?: AddEventListenerOptions | boolean,
  ) => {
    const own = typeof options === 'object' ? options : { capture: options }
    add(type, run, { signal: control.signal, ...own })
  }) as typeof window.addEventListener)
  vi.stubGlobal('innerHeight', 900)
  vi.stubGlobal('scrollY', 0)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  // happy-dom no tiene las fuentes del documento.
  Object.defineProperty(document, 'fonts', {
    value: { ready: Promise.resolve() },
    configurable: true,
  })
  // Todo se ve, salvo lo que la prueba deja debajo de la ventana.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const top = [...boxes].find(([selector]) => this.matches(selector))?.[1] ?? 100
    return { top, bottom: top + 200, height: 200 } as DOMRect
  })
})
afterEach(async () => {
  if (root) await act(async () => root!.unmount())
  root = undefined
  control.abort()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.documentElement.removeAttribute(TRAVEL_ATTRIBUTE)
  document.body.innerHTML = ''
  document.head.innerHTML = ''
  location.hash = ''
})

describe('del índice a la guía', () => {
  it('desde la escena viajan su huevo, su lugar y su nombre; lo demás se va', () => {
    open(renderToString(indexPage))
    swap('/dofus-vulbis')
    expect(names()).toEqual({
      '.dscene__egg': 'dofus-egg',
      '.dscene__back': 'dofus-place',
      '.dscene__n': 'dofus-name',
      '.dscene__txt': 'dofus-out-facts',
      '.dscene__steps': 'dofus-out-steps',
      '.dscene__trail': 'dofus-out-trail',
      '.dscene__row': 'dofus-out-row',
    })
  })

  it('una parada, que lleva a su sitio de la guía, viaja igual', () => {
    open(renderToString(indexPage))
    swap('/dofus-vulbis#p2')
    expect(names()['.dscene__egg']).toBe('dofus-egg')
  })

  it('desde la tarjeta de otro viaja la suya', () => {
    open(renderToString(indexPage))
    swap('/dofus-ocre')
    expect(names()).toEqual({
      [`${OCRE} .dgal__egg`]: 'dofus-egg',
      [`${OCRE} .dgal__place`]: 'dofus-place',
      [`${OCRE} .dgal__n`]: 'dofus-name',
    })
  })

  it('a una página que no es de un Dofus, o con la tarjeta fuera de la ventana, no viaja nada', () => {
    open(renderToString(indexPage))
    swap('/metalogros')
    expect(names()).toEqual({})
    boxes.set('.dgal__cell > a', 2000)
    swap('/dofus-ocre')
    expect(names()).toEqual({})
  })

  it('la guía los recibe, avisa mientras dura y luego suelta los nombres', async () => {
    open(guide, '/guias-dofus')
    const finish = reveal()
    expect(names()).toEqual({
      '.dback__egg': 'dofus-egg',
      '.dback__stage': 'dofus-place',
      '.darr__n': 'dofus-name',
      '.darr__id': 'dofus-in-facts',
      '.darr__side': 'dofus-in-steps',
      '.dbar': 'dofus-in-row',
    })
    expect(document.documentElement.hasAttribute(TRAVEL_ATTRIBUTE)).toBe(true)
    finish()
    await vi.waitFor(() => expect(names()).toEqual({}))
    expect(document.documentElement.hasAttribute(TRAVEL_ATTRIBUTE)).toBe(false)
  })

  it('a una parada se llega por el camino, no por la llegada de la guía', () => {
    location.hash = '#p3'
    open(guide, '/guias-dofus')
    reveal()
    expect(names()).toMatchObject({ '.dback__egg': 'dofus-egg', '.dguide__in': 'dofus-in-steps' })
    expect(names()).not.toHaveProperty(['.darr__side'])
  })

  it('desde la portada, la guía entra como cualquier página', () => {
    open(guide, '/')
    reveal()
    expect(names()).toEqual({})
  })
})

describe('de una guía', () => {
  it('desde el final, a otro Dofus viaja su huevo de la fila', () => {
    open(guide)
    vi.stubGlobal('scrollY', 5000)
    swap('/dofus-ocre')
    expect(names()['.deggs a[href="/dofus-ocre"]']).toBe('dofus-egg')
    expect(Object.keys(names())).not.toContain('.dback__egg')
  })

  it('en el móvil, abajo del todo viaja la escena del final', () => {
    boxes.set('.dback__stage', -4000)
    open(guide)
    vi.stubGlobal('scrollY', 5000)
    swap('/guias-dofus')
    expect(names()).toMatchObject({ '.dend__egg': 'dofus-egg', '.dend__scene': 'dofus-place' })
  })

  it('al volver con la flecha de atrás, la página guardada no arrastra los nombres', () => {
    open(guide)
    swap('/guias-dofus')
    expect(names()).not.toEqual({})
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    expect(names()).toEqual({})
  })
})

describe('entre la guía y sus misiones', () => {
  const row = (id: string, href: string) =>
    `<li id="${id}" class="dquest" data-scene="0"><span class="dquest__npc"><img></span><span class="dquest__name"><a href="${href}"></a></span></li>`
  const path = guide.replace(
    '<div class="dguide__in">',
    `<div class="dguide__in"><ul><li class="dprep__quest"><span class="dquest__npc"><img></span><span class="dprep__t"><span><a href="/previa"></a></span></span></li></ul>
     <section class="dstop"><div class="dstop__place"></div><ol>${row('m1', '/uno')}${row('m2', '/dos')}</ol></section>`,
  )
  const QUEST = {
    '#m2 .dquest__name': 'quest-title',
    '#m2 .dquest__npc img': 'quest-giver',
    '.dback__egg': 'dofus-egg',
    '.dback__stage': 'dofus-place',
    '.dbar': 'dofus-bar',
  }
  afterEach(() => sessionStorage.clear())

  it('al salir viajan quien la da, su título, el lugar, el huevo y la barra', () => {
    open(path)
    swap('/dos')
    expect(names()).toEqual({ ...QUEST, '.dguide__in': 'dofus-out-steps' })
  })

  it('una misión previa sale de su fila', () => {
    open(path)
    swap('/previa')
    const at = '.dprep__quest:has(a[href="/previa"])'
    expect(names()).toMatchObject({
      [`${at} .dprep__t > span`]: 'quest-title',
      [`${at} .dquest__npc img`]: 'quest-giver',
    })
  })

  it('en el móvil, el lugar es el de su parada', () => {
    boxes.set('.dback__stage, .dback__egg', -4000)
    boxes.set('.dend__egg', 9000)
    open(path)
    swap('/dos')
    expect(names()).toMatchObject({
      '.dstop:has(#m2) .dstop__place': 'dofus-place',
      '.dbar__egg img': 'dofus-egg',
    })
  })

  it('en el móvil, una previa no tiene parada: el lugar no viaja y lo demás sí', () => {
    boxes.set('.dback__stage, .dback__egg', -4000)
    boxes.set('.dend__egg', 9000)
    open(path)
    const looked = vi.spyOn(document, 'querySelector')
    swap('/previa')
    // Un :has() dentro de otro no vale en CSS: el navegador se para ahí y no viaja nada.
    expect(looked.mock.calls.flat().filter((selector) => /:has\(.*:has\(/.test(selector))).toEqual(
      [],
    )
    expect(Object.values(names())).toEqual(
      expect.arrayContaining(['quest-title', 'quest-giver', 'dofus-egg', 'dofus-bar']),
    )
    expect(Object.values(names())).not.toContain('dofus-place')
  })

  it('la página guardada sabe de dónde se vuelve, no de dónde se llegó la primera vez', () => {
    open(path, '/guias-dofus')
    reveal()
    vi.stubGlobal('navigation', {
      activation: {
        navigationType: 'traverse',
        from: { url: new URL('/dos', location.href).href },
      },
    })
    reveal()
    expect(names()).toEqual({ ...QUEST, '.dguide__in': 'dofus-in-steps' })
  })

  it('al volver, la guía baja hasta su fila y enseña ya su lugar', () => {
    sessionStorage.setItem(
      'ta-web:camino-dofus',
      JSON.stringify({ scenes: ['/a-800.avif 800w, /a-1600.avif 1600w'] }),
    )
    const down = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
    vi.stubGlobal('innerWidth', 700)
    location.hash = '#m2'
    open(path, '/dos')
    reveal()
    expect(down.mock.contexts).toEqual([document.getElementById('m2')])
    expect(names()).toEqual({ ...QUEST, '.dguide__in': 'dofus-in-steps' })
    expect(document.getElementById(ARRIVAL_PLACE_ID)!.textContent).toBe(
      '.dback__place:first-child img{content:url("/a-800.avif")}',
    )
  })
})

describe('al volver al índice', () => {
  it('la escena ya es la del Dofus del que se viene, y la isla la completa sin avisos', async () => {
    const problems = vi.spyOn(console, 'error').mockImplementation(() => {})
    open(renderToString(indexPage), '/dofus-ocre')
    expect(scene().dataset.dofus).toBe('dofus-ocre')
    expect(scene().style.getPropertyValue('--egg')).toBe('#c80')
    expect(scene().querySelector('.dscene__n')!.textContent).toBe('Dofus Ocre')
    expect(scene().querySelector<HTMLImageElement>('.dscene__egg img')!.src).toContain('ocre')
    expect(scene().querySelector<HTMLImageElement>('.dscene__place img')!.srcset).toContain('ocre')
    expect(scene().hasAttribute('data-from')).toBe(true)
    const finish = reveal()
    expect(names()).toMatchObject({
      '.dscene__egg': 'dofus-egg',
      '.dscene__steps': 'dofus-in-steps',
    })

    await act(async () => {
      root = hydrateRoot(document.body.firstElementChild!, indexPage)
    })
    // Mientras dura el viaje no se toca lo que viaja.
    expect(scene().hasAttribute('data-from')).toBe(true)
    await act(async () => finish())
    await vi.waitFor(() => expect(scene().hasAttribute('data-from')).toBe(false))
    expect(scene().className).toContain('is-arrived')
    expect(scene().textContent).toContain('Trabajo de Dofus Ocre')
    expect(scene().textContent).toContain('Paso de Dofus Ocre')
    expect(scene().querySelector('[aria-pressed="true"]')!.getAttribute('aria-label')).toBe(
      'Dofus Ocre',
    )
    expect(problems).not.toHaveBeenCalled()
  })

  it('desde otra página se abre con el de siempre', () => {
    open(renderToString(indexPage), '/metalogros')
    expect(scene().dataset.dofus).toBe('dofus-vulbis')
    expect(scene().hasAttribute('data-from')).toBe(false)
  })
})
