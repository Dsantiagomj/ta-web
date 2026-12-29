import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { DofusIndex } from '@/components/dofus/DofusIndex'
import { PlannerCards } from '@/components/planner/PlannerCards'
import type { DofusIndexView, IndexDofus } from '@/lib/dofus-guides/index-view'
import { dofusPlace } from '@/lib/dofus-guides/places'
import type { DofusStep } from '@/lib/dofus-guides/steps'

// /guias-dofus tal como sale del servidor: la escena del primero con su camino, todas las tarjetas
// y los que vienen. Es lo que se ve sin JavaScript y lo primero que pinta el navegador.

const steps = (count: number): DofusStep[] =>
  Array.from({ length: count }, (_, index) => ({ name: `Paso ${index}`, href: `/paso-${index}` }))
const dofus = (slug: string, extra: Partial<IndexDofus> = {}): IndexDofus => ({
  name: `El ${slug}`,
  slug,
  href: `/${slug}`,
  work: '9 misiones en 1 logro',
  level: 'Nivel 180',
  egg: `/huevo/${slug}.webp`,
  place: dofusPlace(slug),
  search: slug,
  steps: { title: 'El logro', steps: steps(3), more: 0 },
  ...extra,
})
const view = (extra: Partial<DofusIndexView>): DofusIndexView => ({
  dofus: [],
  soon: [],
  filters: [],
  featured: 0,
  ...extra,
})
const html = (extra: Partial<DofusIndexView>) =>
  renderToStaticMarkup(<DofusIndex view={view(extra)} intro={null} />)
const part = (markup: string, from: string, to: string) =>
  markup.slice(markup.indexOf(from), markup.indexOf(to))
const scene = (markup: string) => part(markup, '<section class="dscene"', '<div class="dgal"')

describe('/guias-dofus del servidor', () => {
  const two = [dofus('dofawa'), dofus('dofus-vulbis', { color: '#5a4fcf' })]

  it('la escena es la del elegido: su lugar con prioridad, su camino y el enlace a su guía', () => {
    const markup = scene(html({ dofus: two, featured: 1 }))
    expect(markup).toContain('--egg:#5a4fcf')
    expect(markup).toMatch(
      /<img src="\/img\/dofus\/lugar-dofus-vulbis-800\.avif"[^>]*fetchPriority="high"/,
    )
    expect(markup).toContain('src="/img/dofus/huevo-dofus-vulbis.avif"')
    expect(markup).toContain('<a href="/paso-0">')
    expect(markup).toMatch(/<a class="dscene__go" href="\/dofus-vulbis">Ver la guía/)
    expect(markup.match(/aria-pressed="true"/g)).toHaveLength(1)
  })

  it('la fila de huevos es un solo alto del tabulador', () => {
    const row = part(scene(html({ dofus: two })), 'role="toolbar"', '</section>')
    expect(row.match(/tabindex="0"/gi)).toHaveLength(1)
    expect(row.match(/tabindex="-1"/gi)).toHaveLength(1)
  })

  it('un solo Dofus no lleva fila', () => {
    expect(html({ dofus: [two[0]!] })).not.toContain('role="toolbar"')
  })

  it('un camino de más de seis paradas dice en el móvil que sigue en la guía', () => {
    const long = dofus('dofus-ebano', { steps: { title: 'X', steps: steps(7), more: 0 } })
    expect(html({ dofus: [long] })).toContain('Ver el resto en la guía')
    expect(html({ dofus: two })).not.toContain('Ver el resto en la guía')
  })

  it('las misiones que la guía pide aparte, y su checklist si la tiene', () => {
    const more = (count: number) =>
      html({ dofus: [dofus('x', { steps: { title: 'X', steps: steps(2), more: count } })] })
    expect(more(1)).toContain('Y una misión más en la guía')
    expect(more(3)).toContain('Y 3 misiones más en la guía')
    expect(more(0)).not.toContain('Abrir su checklist')
    const own = { title: 'X', steps: steps(2), more: 0, checklist: '/checklist-x' }
    expect(html({ dofus: [dofus('x', { steps: own })] })).toContain(
      '<a class="dscene__check" href="/checklist-x">Abrir su checklist</a>',
    )
  })

  it('un Dofus nuevo, sin su lugar dibujado, sale con el huevo de su objeto', () => {
    const markup = html({ dofus: [dofus('dofus-nuevo')] })
    expect(markup).not.toContain('/img/dofus/')
    expect(markup).toContain('src="/huevo/dofus-nuevo.webp" width="512"')
  })

  it('cada tarjeta es un enlace con lo suyo, y sus dibujos esperan', () => {
    const markup = html({
      dofus: [dofus('dofawa', { questRows: '1 2', tag: 'event', tagLabel: 'Evento' })],
    })
    const card = part(markup, '<li class="dgal__cell"', '</ul>')
    expect(card).toContain('data-tag="event" data-q="1 2"')
    expect(card).toContain('<a href="/dofawa">')
    expect(card).toContain('<span class="dgal__tag">Evento</span>')
    expect(card.match(/loading="lazy"/g)).toHaveLength(2)
  })

  it('los que vienen, sin enlace a una guía y con su checklist si ya está', () => {
    const soon = [
      { name: 'Jyfus', slug: 'jyfus', search: 'jyfus' },
      { name: 'Silvestre', slug: 'silvestre', search: 'silvestre', checklist: '/lista' },
    ]
    const markup = html({ dofus: two, soon })
    expect(markup).toContain('En camino')
    expect(markup).not.toContain('href="/jyfus"')
    expect(markup).toContain('<a href="/lista" aria-label="Checklist: Silvestre">Checklist</a>')
    expect(html({ dofus: two })).not.toContain('En camino')
  })

  it('sin ninguna guía no hay escena, y la página sale', () => {
    expect(html({})).not.toContain('dscene')
  })
})

describe('las tarjetas del planificador', () => {
  const card = (index: number) => ({
    name: `Dofus ${index}`,
    slug: `dofus-${index}`,
    egg: { src: `/img/game/dofus/${index}.webp`, width: 128, height: 128 },
    color: '#dce1c9',
    line: { dark: '#dce1c9', light: '#6f735f' },
    meta: ['12 logros', 'Nivel 20'],
  })
  const markup = renderToStaticMarkup(
    <PlannerCards cards={Array.from({ length: 8 }, (_, i) => card(i))} locked={false} />,
  )

  it('los huevos de las primeras cargan ya y con prioridad; el resto, en diferido', () => {
    const imgs = [...markup.matchAll(/<img [^>]*>/g)].map((m) => m[0])
    expect(imgs).toHaveLength(8)
    for (const img of imgs.slice(0, 4)) {
      expect(img).toContain('fetchPriority="high"')
      expect(img).not.toContain('loading="lazy"')
    }
    for (const img of imgs.slice(4)) expect(img).toContain('loading="lazy"')
  })

  it('el borde va en el color de su Dofus para cada modo, y las cifras en bloques que no se parten', () => {
    expect(markup).toContain('--egg:#dce1c9;--egg-line-dark:#dce1c9;--egg-line-light:#6f735f')
    expect(markup).toContain(
      '<span class="dcard__m"><span class="inline-block">12 logros -</span> ' +
        '<span class="inline-block">Nivel 20</span></span>',
    )
  })
})
