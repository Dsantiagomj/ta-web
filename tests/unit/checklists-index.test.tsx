import { existsSync } from 'node:fs'
import path from 'node:path'

import { renderToStaticMarkup } from 'react-dom/server'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { LINEUP } from '@/components/home/lineup/cast'
import { ChecklistsIndex } from '@/components/checklists/ChecklistsIndex'
import { castOf, FIGURE_ART } from '@/components/checklists/windows/cast'
import type { ImageAsset } from '@/components/ui/types'
import type { ChecklistEntry, ChecklistTeaser } from '@/lib/checklists/list'
import type { ChecklistRoute, ChecklistRoutes } from '@/lib/checklists/routes'

// El índice /checklists (DESIGN.md, Checklists index): cada checklist, un ventanal a su sitio del
// juego con su personaje; la abierta dice su frase, su tamaño o por dónde vas y lleva a su página.

const asset = (src: string, width = 128): ImageAsset => ({ src, width, height: width })

const entry = (slug: string, more: Partial<ChecklistEntry> = {}): ChecklistEntry => ({
  name: slug,
  slug,
  state: 'published',
  href: `/${slug}`,
  ...more,
})

const nebuloso = entry('checklist-nebuloso', {
  name: 'Dofus Nebuloso',
  description: 'Lo que escribió Torre.',
  egg: asset('/media/nebuloso.png'),
})
const progresion = entry('checklist-progresion', { name: 'Progresión completa: nivel 1-200' })
const legacy = entry('lista-ocre', {
  state: 'preparing',
  href: 'https://www.torrentearcano.com/lista-ocre',
  legacy: true,
})
const added = entry('checklist-nueva', {
  name: 'Dofus Nuevo',
  description: 'La frase del panel.',
  egg: asset('/media/nuevo.png'),
  scene: asset('/media/zona.jpg', 960),
  npc: asset('/media/pnj.png', 300),
})
const off: ChecklistEntry = {
  name: 'Checklist del Jyfus',
  slug: 'checklist-jyfus',
  state: 'preparing',
  egg: asset('/media/jyfus.png'),
}
const teaser: ChecklistTeaser = {
  label: 'En camino',
  text: '???',
  egg: asset('/media/soon.png'),
  scene: asset('/media/krosmoz.jpg', 960),
}

const route = (more: Partial<ChecklistRoute> = {}): ChecklistRoute => ({
  id: 7,
  kind: 'steps',
  size: 300,
  dofus: [],
  ...more,
})

const render = (
  entries: ChecklistEntry[],
  soon: ChecklistTeaser | null = null,
  routes: ChecklistRoutes = {},
) => renderToStaticMarkup(<ChecklistsIndex entries={entries} teaser={soon} routes={routes} />)
const windowsOf = (markup: string) => markup.match(/<li[^>]*>[\s\S]*?<\/li>/g) ?? []

describe('castOf', () => {
  it('van en el orden de la portada, con su nombre corto; las que no están en él, después', () => {
    const cast = castOf([added, nebuloso, off, legacy, progresion])
    expect(cast.map(({ entry: { slug } }) => slug)).toEqual([
      'checklist-progresion',
      'lista-ocre',
      'checklist-nebuloso',
      'checklist-nueva',
      'checklist-jyfus',
    ])
    expect(cast[0]!.name).toBe('Progresión')
  })

  it('una nueva sale con lo que Torre escribió en el panel', () => {
    expect(castOf([added])[0]).toMatchObject({
      name: 'Dofus Nuevo',
      text: 'La frase del panel.',
      who: undefined,
      place: undefined,
    })
  })

  it('cada personaje de la portada tiene su encuadre', () => {
    for (const { framing } of castOf(LINEUP.map(({ slug }) => entry(slug)))) {
      for (const part of [framing.eyes, framing.face, framing.tall]) {
        expect(part).toBeGreaterThan(0)
        expect(part).toBeLessThan(1)
      }
    }
  })
})

describe('los personajes en grande', () => {
  it.each(FIGURE_ART.map((art) => [art.src, art] as const))(
    '%s mide lo que dice',
    async (_, art) => {
      const files = art.srcSet!.split(', ').map((one) => one.split(' '))
      expect(files).toHaveLength(2)
      for (const [src, width] of files) {
        const file = path.join('public', src!)
        expect(existsSync(file), file).toBe(true)
        // La mitad de un ancho impar se redondea a un lado u otro.
        const real = (await sharp(file).metadata()).width!
        expect(Math.abs(real - parseInt(width!, 10)), file).toBeLessThanOrEqual(1)
      }
      const { width, height } = await sharp(path.join('public', art.src)).metadata()
      expect([width, height]).toEqual([art.width, art.height])
    },
  )
})

describe('ChecklistsIndex', () => {
  it('sin checklists que enseñar, el título y un aviso en vez de las ventanas', () => {
    const markup = render([])
    expect(markup).toMatch(/<h1 class="ck-h1">Checklists<\/h1>/)
    expect(markup).not.toContain('data-windows')
    expect(markup).toContain('class="empty"')
    expect(markup).toContain('Todavía no hay checklists publicadas.')
  })

  it('el servidor abre la primera y cada ventana es un solo enlace con su nombre', () => {
    const markup = render([nebuloso, progresion])
    const windows = windowsOf(markup)
    expect(windows).toHaveLength(2)
    expect(windows[0]).toMatch(/<li class="vt__p is-on"[^>]*data-window="checklist-progresion"/)
    expect(windows[1]).toMatch(/<li class="vt__p"[^>]*data-window="checklist-nebuloso"/)
    for (const window of windows) expect(window.match(/<a /g)).toHaveLength(1)
    expect(windows[1]).toContain('href="/checklist-nebuloso"')
    expect(markup).not.toContain('class="empty"')
    // El arte es decorativo: el nombre es el texto del enlace.
    expect(markup.match(/<img [^>]*>/g)!.every((img) => img.includes('alt=""'))).toBe(true)
  })

  it('dice su tamaño y a qué ID se apuntan sus marcas; el progreso, vacío hasta que se sabe', () => {
    const [window] = windowsOf(render([nebuloso], null, { 'checklist-nebuloso': route() }))
    expect(window).toContain('data-checklist="7"')
    expect(window).toContain('300 pasos')
    expect(window).toMatch(/data-poster-progress="checklist-nebuloso" hidden=""/)
    expect(window).toMatch(/data-short-pct="checklist-nebuloso" hidden=""/)
  })

  it('la de almas se busca por «souls»', () => {
    const [window] = windowsOf(
      render([entry('lista-ocre')], null, { 'lista-ocre': route({ kind: 'souls', size: 337 }) }),
    )
    expect(window).toContain('data-checklist="souls"')
    expect(window).toContain('337 almas')
  })

  it('con varios Dofus enseña el camino de huevos; con uno, solo el suyo junto al nombre', () => {
    const dofus = ['Esmeralda', 'Púrpura', 'Turquesa'].map((name) => ({
      name,
      egg: asset(`/media/${name}.png`),
    }))
    const [many] = windowsOf(render([nebuloso], null, { 'checklist-nebuloso': route({ dofus }) }))
    expect(many).toContain('vt__road')
    expect(many).toContain('Esmeralda, Púrpura')
    expect(many).not.toContain('nebuloso.png')
    const [one] = windowsOf(
      render([nebuloso], null, { 'checklist-nebuloso': route({ dofus: dofus.slice(0, 1) }) }),
    )
    expect(one).not.toContain('vt__road')
    expect(one).toContain('nebuloso.png')
  })

  it('una nueva usa la escena, el PNJ y el huevo del panel', () => {
    const [window] = windowsOf(render([added]))
    for (const src of ['zona.jpg', 'pnj.png', 'nuevo.png']) expect(window).toContain(src)
    expect(window).toContain('La frase del panel.')
  })

  it('una En preparación que enlaza a la web anterior es una más, sin progreso', () => {
    const [window] = windowsOf(render([legacy]))
    expect(window).toContain(`href="${legacy.href}"`)
    expect(window).not.toContain('En preparación')
    expect(window).not.toContain('data-poster-progress')
  })

  it('una En preparación sin enlace sale apagada, no se abre y dice «En preparación»', () => {
    const [window] = windowsOf(render([off]))
    expect(window).toContain('vt__p--off')
    expect(window).toContain('aria-disabled="true"')
    expect(window).toContain('<small>En preparación</small>')
    expect(window).toContain('jyfus.png')
    expect(window).not.toMatch(/<a |data-window/)
  })

  it('la «???» va la última, sin enlace, con su etiqueta y su texto', () => {
    const windows = windowsOf(render([nebuloso], teaser))
    expect(windows).toHaveLength(2)
    const soon = windows.at(-1)!
    expect(soon).toContain('vt__p--soon')
    expect(soon).not.toMatch(/<a |data-window/)
    expect(soon).toContain('<small>En camino</small><b>???</b>')
    expect(soon).toContain('krosmoz.jpg')
    expect(render([nebuloso])).not.toContain('vt__p--soon')
  })

  it('solo la abierta carga su paisaje y su personaje con prioridad', () => {
    const windows = windowsOf(render([nebuloso, progresion, legacy]))
    const eager = windows.map((window) => window.match(/<img [^>]*fetchPriority="high"/gi)?.length)
    expect(eager).toEqual([2, undefined, undefined])
  })
})
