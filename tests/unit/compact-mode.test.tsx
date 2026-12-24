import { isValidElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { CompactLock } from '@/components/game/compact/CompactLock'
import { GuideViewSwitch } from '@/components/game/GuideViewSwitch'
import { GuideSteps } from '@/components/game/GuideBody'
import { QuestHeader } from '@/components/game/QuestHeader'
import { compactHref, compactNextHref, seesCompact } from '@/lib/guides/compact'
import type { GuideStep, QuestHeaderData, RichTextState } from '@/lib/guides/page'
import type { Viewer } from '@/lib/members/viewer'

// PREM-2 (L-01, cuentas-premium S2, S8): el modo compacto de las guías. La guía completa sigue
// igual para todos; /compacto/<slug> es la misma guía más densa, solo con Premium.

const html = (node: React.ReactNode) => renderToStaticMarkup(node)

const paragraph = (value: string) =>
  ({
    root: {
      type: 'root',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [
        { type: 'paragraph', version: 1, children: [{ type: 'text', text: value, version: 1 }] },
      ],
    },
  }) as unknown as RichTextState

const shot = (key: string, priority = false) => ({
  kind: 'image' as const,
  key,
  image: { src: `/img/${key}.webp`, width: 800, height: 470 },
  alt: `Captura ${key}`,
  priority,
})

const steps: GuideStep[] = [
  {
    key: 'p1',
    blocks: [
      { kind: 'richText', key: 't1', content: paragraph('Habla con Oto Mustam.') },
      shot('a', true),
      shot('b'),
      { kind: 'richText', key: 't2', content: paragraph('Luego, el camino.') },
      shot('c'),
    ],
  },
  { key: 'p2', blocks: [{ kind: 'richText', key: 't3', content: paragraph('Sin capturas.') }] },
]

const viewer = (plan: 'free' | 'premium' | 'lapsed'): Viewer => ({
  signedIn: true,
  memberId: 'm1',
  name: 'Lin',
  email: 'lin@example.test',
  image: null,
  premium: plan === 'premium',
  plan,
})

describe('las direcciones del modo compacto', () => {
  it('/compacto/<slug> para la guía y la siguiente misión', () => {
    expect(compactHref('un-hierro-particular')).toBe('/compacto/un-hierro-particular')
    expect(compactNextHref('/una-empunadura-que-dura')).toBe('/compacto/una-empunadura-que-dura')
  })

  it('un enlace que no es una guía de este sitio se queda como está', () => {
    expect(compactNextHref('https://www.torrentearcano.com/x')).toBe(
      'https://www.torrentearcano.com/x',
    )
    expect(compactNextHref('//otro.test/x')).toBe('//otro.test/x')
  })
})

describe('quién ve el modo compacto', () => {
  it('solo un miembro con Premium ahora', () => {
    expect(seesCompact(viewer('premium'))).toBe(true)
    expect(seesCompact(viewer('free'))).toBe(false)
    // Premium terminado: el mismo candado, sin decir por qué.
    expect(seesCompact(viewer('lapsed'))).toBe(false)
    expect(seesCompact({ signedIn: false })).toBe(false)
  })
})

describe('GuideViewSwitch', () => {
  it('dos enlaces, «Guía completa» y «Modo compacto» con la etiqueta Premium', () => {
    const markup = html(<GuideViewSwitch slug="un-hierro-particular" current="full" />)
    expect(markup).toContain('<nav class="vsw" aria-label="Vista de la guía">')
    expect(markup).toContain(
      '<a href="/un-hierro-particular" aria-current="page">Guía completa</a>',
    )
    expect(markup).toContain(
      '<a href="/compacto/un-hierro-particular">Modo compacto <span class="vsw__tag">Premium</span></a>',
    )
  })

  it('en /compacto la actual es «Modo compacto»', () => {
    const markup = html(<GuideViewSwitch slug="x" current="compact" />)
    expect(markup).toContain('<a href="/x">Guía completa</a>')
    expect(markup).toContain('<a href="/compacto/x" aria-current="page">Modo compacto')
  })
})

describe('QuestHeader compacto', () => {
  const data: QuestHeaderData = {
    meta: { zone: 'Brakmar', level: 172 },
    giver: {
      name: 'Oto Mustam',
      right: { src: '/img/pnj.webp', width: 336, height: 720 },
      coordinates: { x: -25, y: 33 },
    },
    prerequisites: [{ label: 'Nivel mínimo 170', quest: false }],
    needs: { items: [], notes: [] },
    rewards: { items: [], notes: [], xp: { max: 5420666 } },
  }

  it('sin el render del PNJ ni la fecha, con «Empieza con» y el selector', () => {
    const markup = html(
      <QuestHeader
        title="Un hierro particular"
        data={data}
        updated="2026-11-15"
        compact
        views={<GuideViewSwitch slug="x" current="compact" />}
      />,
    )
    expect(markup).toContain('class="qhead qhead--compact"')
    expect(markup).not.toContain('class="giver"')
    expect(markup).not.toContain('qhead__updated')
    expect(markup).toContain('Oto Mustam')
    expect(markup).toContain('class="vsw"')
  })

  it('la guía completa no cambia: render, fecha y el selector si se le da', () => {
    const markup = html(
      <QuestHeader
        title="x"
        data={data}
        updated="2026-11-15"
        views={<GuideViewSwitch slug="x" current="full" />}
      />,
    )
    expect(markup).toContain('<header class="qhead" data-giver="">')
    expect(markup).toContain('class="giver"')
    expect(markup).toContain('qhead__updated')
    expect(markup).toContain('class="vsw"')
  })
})

describe('GuideSteps con las capturas plegadas', () => {
  it('cada grupo de capturas va en un <details> cerrado con «Ver capturas» y cuántas son', () => {
    const markup = html(<GuideSteps steps={steps} foldShots />)
    const folds = markup.match(/<details class="fold shots" data-shots="">/g) ?? []
    expect(folds).toHaveLength(2)
    expect(markup).not.toContain('<details class="fold shots" data-shots="" open')
    expect(markup).toMatch(
      /<summary class="fold__s shots__btn">[^]*?Ver capturas[^]*?Ocultar capturas[^]*?<span class="shots__n">2<\/span><\/summary><div class="figs">/,
    )
    expect(markup).toMatch(/<span class="shots__n">1<\/span><\/summary><div class="figs">/)
    // El texto sigue fuera, a la vista, en su orden.
    expect(markup.indexOf('Habla con Oto Mustam.')).toBeLessThan(markup.indexOf('Captura a'))
    expect(markup.indexOf('Captura b')).toBeLessThan(markup.indexOf('Luego, el camino.'))
    expect(markup).toContain('Sin capturas.')
  })

  it('plegada, ninguna captura se pide con prioridad', () => {
    // Control: suelta, la primera captura sí se pide con prioridad.
    expect(html(<GuideSteps steps={steps} />)).toMatch(/fetchpriority="high"/i)
    const markup = html(<GuideSteps steps={steps} foldShots />)
    expect(markup).not.toMatch(/fetchpriority="high"/i)
  })

  it('sin foldShots, las capturas siguen sueltas como siempre', () => {
    const markup = html(<GuideSteps steps={steps} />)
    expect(markup).not.toContain('<details')
    expect(markup).toContain('<div class="figs">')
  })
})

describe('el candado de /compacto', () => {
  const lock = (signedIn: boolean) =>
    html(
      <CompactLock
        slug="un-hierro-particular"
        title="Un hierro particular"
        meta={{ zone: 'Brakmar', level: 172 }}
        signedIn={signedIn}
      />,
    )

  it('el título de la guía, la frase del candado y sus dos botones', () => {
    const markup = lock(true)
    expect(markup).toContain('<h1 class="qhead__title">Un hierro particular</h1>')
    expect(markup).toContain('Misión de Brakmar')
    expect(markup).toContain('El modo compacto es de Premium')
    expect(markup).toContain('La guía completa sigue siendo gratis para todo el mundo.')
    expect(markup).toContain('href="/premium"')
    expect(markup).toMatch(
      /<a class="mb-btn mb-btn--secondary" href="\/un-hierro-particular">Ver la guía completa<\/a>/,
    )
    expect(markup).toContain('aria-current="page">Modo compacto')
  })

  it('sin cuenta, además «Entra con tu cuenta», que vuelve a la guía compacta', () => {
    expect(lock(false)).toContain(
      `href="/entrar?next=${encodeURIComponent('/compacto/un-hierro-particular')}">Entra con tu cuenta</a>`,
    )
    expect(lock(true)).not.toContain('Entra con tu cuenta')
  })

  it('es un componente de servidor sin la guía: no recibe pasos ni capturas', () => {
    const element = <CompactLock slug="x" title="x" meta={{}} signedIn={false} />
    expect(isValidElement(element)).toBe(true)
    expect(Object.keys(element.props).sort()).toEqual(['meta', 'signedIn', 'slug', 'title'])
  })
})
