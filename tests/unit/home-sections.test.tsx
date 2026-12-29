import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Areas } from '@/components/home/Areas'
import { Author } from '@/components/home/Author'
import { GuideTour } from '@/components/home/GuideTour'
import { Lineup } from '@/components/home/lineup/Lineup'
import { Perks } from '@/components/home/perks/Perks'
import { Tools } from '@/components/home/tools/Tools'
import { section, social } from '@/components/site/nav'
import { resolveNavigation } from '@/lib/site-copy/navigation'
import { resolveIndexTexts, resolveSiteSettings } from '@/lib/site-copy/resolve'

const html = (node: React.ReactNode) => renderToStaticMarkup(node)
const thin = '<span class="amount__th"> </span>'

describe('Qué vas a encontrar', () => {
  const counts = { guides: 1272, achievements: 214 }
  const places = [
    { name: 'Tablero', href: '/tablero' },
    { name: 'Intercambio de almas', href: '/intercambios' },
  ]
  const markup = html(<Areas counts={counts} planner places={places} />)
  /** Las tarjetas en su orden: el título y adónde lleva, si es un enlace. */
  const cards = (page: string) =>
    [
      ...page.matchAll(
        /<h3 class="area__t">(?:<a[^>]*href="([^"]+)"[^>]*>)?([^<]+)(?:<\/a>)?<\/h3>/g,
      ),
    ].map((m) => [m[2], m[1]])

  it('el cartel de las misiones y las tarjetas; cada una va adonde el menú', () => {
    expect(markup).toMatch(/<h2[^>]*>Qué vas a encontrar<\/h2>/)
    expect(cards(markup)).toEqual([
      ['Misiones y logros', section('misiones').href],
      ['Guías de Dofus', section('dofus').href],
      ['Checklists', section('checklists').href],
      ['Planificador', '/planificador'],
      ['Juegos', section('juegos').href],
      ['Comunidad', undefined],
    ])
    expect(markup.match(/areas__big/g)).toHaveLength(1)
  })

  it('sin cuentas no hay planificador que enseñar', () => {
    expect(cards(html(<Areas counts={counts} places={places} />)).map(([name]) => name)).toEqual([
      'Misiones y logros',
      'Guías de Dofus',
      'Checklists',
      'Juegos',
      'Comunidad',
    ])
  })

  it('Comunidad enlaza sus sitios encendidos y el Discord de Torre, en otra pestaña', () => {
    const links = (page: string) =>
      [
        ...page
          .slice(page.indexOf('class="area__links"'))
          .matchAll(/<a[^>]*href="([^"]+)"[^>]*>(?:<svg.*?<\/svg>)?([^<]+)/g),
      ].map((m) => [m[2], m[1]])
    expect(links(markup)).toEqual([
      ['Tablero', '/tablero'],
      ['Intercambio de almas', '/intercambios'],
      ['Discord', social('discord').href],
    ])
    expect(markup).toContain('target="_blank" rel="noopener"')
    expect(markup).toContain('(se abre en otra pestaña)')
    const socials = {
      ...resolveSiteSettings(null).socials,
      discord: { url: 'https://discord.gg/otro', handle: '' },
    }
    expect(links(html(<Areas counts={counts} socials={socials} />))).toEqual([
      ['Discord', 'https://discord.gg/otro'],
    ])
  })

  it('lo que está «Próximamente» no sale: Clases y Mazmorras esperan a tener páginas', () => {
    expect(markup).not.toContain('Próximamente')
    expect(markup).not.toContain('Clases')
    expect(markup).not.toContain('Mazmorras<')
  })

  it('Clases y Mazmorras, ya abiertas, van antes que Comunidad, que cierra con sus enlaces', () => {
    const { sections } = resolveNavigation({
      sections: [
        { key: 'clases', soon: false },
        { key: 'mazmorras', soon: false },
      ],
    })
    const open = cards(html(<Areas counts={counts} planner sections={sections} />))
    expect(open.map(([name]) => name).slice(3)).toEqual([
      'Planificador',
      'Juegos',
      'Clases',
      'Mazmorras',
      'Comunidad',
    ])
  })

  it('sigue la navegación de Torre: sin la sección oculta y con la que ya abrió', () => {
    const { sections } = resolveNavigation({
      sections: [
        { key: 'dofus', visible: false },
        { key: 'comunidad', visible: false },
        { key: 'clases', soon: false },
      ],
    })
    const custom = cards(html(<Areas counts={counts} sections={sections} />))
    expect(custom).toContainEqual(['Clases', section('clases').href])
    for (const name of ['Guías de Dofus', 'Comunidad', 'Mazmorras']) {
      expect(custom.map(([title]) => title)).not.toContain(name)
    }
    expect(html(<Areas counts={counts} sections={resolveNavigation(null).sections} />)).toBe(
      html(<Areas counts={counts} />),
    )
  })

  it('las cifras del cartel salen del servidor, con el espacio fino de los miles', () => {
    expect(markup).toContain(`<span class="amount">1${thin}272</span>`)
    expect(markup).toContain('<span class="amount">214</span>')
    expect(markup).toContain(
      'logros. Búscalas por nombre, zona o historia, de Astrub al Selocalipsis.',
    )
  })

  it('con una sola guía o un solo logro, en singular', () => {
    const one = html(<Areas counts={{ guides: 1, achievements: 1 }} />)
    expect(one).toContain('</span></span> misión en <span class="fig">')
    expect(one).toContain('</span></span> logro. Búscalas')
  })

  it('cada enlace lleva su frase como descripción', () => {
    for (const id of markup.matchAll(/aria-describedby="([^"]+)"/g)) {
      expect(markup).toContain(`id="${id[1]}"`)
    }
    expect(markup.match(/aria-describedby=/g)).toHaveLength(5)
  })
})

describe('Una guía para cada misión', () => {
  const markup = html(<GuideTour />)

  it('cuatro puntos numerados y la guía de verdad con los mismos números', () => {
    expect(markup).toMatch(/<h2[^>]*>Una guía para cada misión<\/h2>/)
    expect(markup.match(/<li class="tour__step"/g)).toHaveLength(4)
    for (const n of [1, 2, 3, 4]) expect(markup).toContain(`data-part="${n}"`)
    expect(markup).toContain('Seis pies bajo tierra')
  })

  it('no carga los estilos de las guías: el chip de coordenadas es solo dibujo', () => {
    const source = readFileSync('src/components/home/GuideTour.tsx', 'utf8')
    expect(source).not.toMatch(/from '@\/components\/game\/(Coordinates|[A-Z]\w+)'/)
    expect(markup).toContain('[7,-19]')
  })

  it('los números de la guía son decorativos: el texto de los puntos lleva el sentido', () => {
    expect(markup).not.toMatch(/class="spec__mark[^"]*"(?![^>]*aria-hidden="true")/)
  })
})

describe('Tu checklist, paso a paso', () => {
  const image = { src: '/media/huevo.webp', width: 128, height: 128 }
  const sheets = {
    'lista-ocre': { kind: 'souls' as const, souls: [{ id: 1, name: 'Gurlo el Terrible', image }] },
    'checklist-progresion': {
      kind: 'road' as const,
      stops: [
        { n: 7, name: 'Dofawa', egg: image },
        { n: 13, name: 'Dofus Plateado', egg: image },
      ],
    },
    'checklist-nebuloso': {
      kind: 'steps' as const,
      steps: [{ n: 1, label: 'Misiones previas', zone: 'Xelorium' }],
      zones: ['Xelorium', 'Frigost'],
    },
  }
  const markup = html(<Lineup sheets={sheets} />)
  const tabs = [...markup.matchAll(/role="tab" id="cl-([^"]+)"[^>]*aria-selected="(\w+)"/g)]

  it('cada checklist publicada, en el orden del reparto; las demás no salen', () => {
    expect(tabs.map(([, slug, on]) => [slug, on])).toEqual([
      ['checklist-progresion', 'true'],
      ['lista-ocre', 'false'],
      ['checklist-nebuloso', 'false'],
    ])
    expect(markup).not.toContain('checklist-silvestre')
    expect(html(<Lineup sheets={{}} />)).toBe('')
  })

  it('cada personaje abre su hoja: sin JavaScript están todas en el HTML', () => {
    for (const [, slug] of tabs) {
      expect(markup).toContain(`aria-controls="clp-${slug}"`)
      expect(markup).toContain(`role="tabpanel" id="clp-${slug}" aria-labelledby="cl-${slug}"`)
      expect(markup).toContain(`href="/${slug}">`)
    }
    expect(markup.match(/ data-on=""/g)).toHaveLength(1)
  })

  it('la hoja enseña lo publicado: el camino, los primeros pasos o las almas', () => {
    expect(markup).toMatch(/title="Dofus Plateado"[^>]*>.*?<small>13<\/small>/)
    expect(markup).toContain('href="/checklist-nebuloso#paso-1"')
    expect(markup).toContain('<b>Misiones previas</b><small>Xelorium</small>')
    expect(markup).toContain('<b>Gurlo el Terrible</b>')
  })

  it('lleva a todas las checklists', () => {
    expect(markup).toMatch(/href="\/checklists"[^>]*>/)
  })
})

describe('Herramientas para jugar', () => {
  const tabs = (page: string) =>
    [...page.matchAll(/role="tab" id="tl-([^"]+)"/g)].map(([, key]) => key)
  const markup = html(<Tools planner places={['/tablero', '/intercambios']} />)

  it('una pestaña por herramienta abierta, con su panel y su enlace en el HTML', () => {
    expect(tabs(markup)).toEqual(['planner', 'games', 'board', 'overlay', 'trades', 'import'])
    for (const key of tabs(markup)) {
      expect(markup).toContain(`role="tabpanel" id="tlp-${key}" aria-labelledby="tl-${key}"`)
    }
    for (const href of ['/planificador', '/juegos', '/tablero', '/intercambios', '/premium']) {
      expect(markup).toContain(`href="${href}"`)
    }
  })

  it('lo que está apagado en este entorno no se nombra', () => {
    expect(tabs(html(<Tools planner={false} places={[]} />))).toEqual(['games'])
    expect(tabs(html(<Tools planner places={['/tablero']} />))).not.toContain('trades')
  })

  it('las que son de Premium llevan a Premium, y a su sitio a quien ya lo tiene', () => {
    expect(markup).toMatch(/when-basic" href="\/premium"/)
    expect(markup).toMatch(/when-premium" href="\/metalogros"/)
    expect(markup).toMatch(/when-premium" href="\/cuenta\/importar"/)
  })

  it('la ventana de muestra no enlaza a ninguna misión y copia el viaje de cada paso', () => {
    const scene = markup.slice(markup.indexOf('class="scene-win"'), markup.indexOf('scene-toast'))
    expect(scene).not.toContain('<a ')
    expect(scene).toContain('data-travel="/travel 4,-19" aria-label="Copiar el viaje a [4,-19]"')
  })
})

describe('Juega con Premium', () => {
  const markup = html(<Perks />)

  it('quien ya tiene Premium no ve la comparación ni nada que le venda', () => {
    expect(markup).toContain('class="home-btn when-basic" href="/premium"')
    expect(markup).toContain('class="perks__compare when-basic"')
    expect(markup).toContain('<span class="when-premium">Tu Premium</span>')
  })

  it('crear la cuenta, solo sin sesión', () => {
    expect(markup).toMatch(/when-out" href="\/entrar\/registro"/)
  })

  it('la comparación se maneja con el teclado y el dibujo no se lee dos veces', () => {
    expect(markup).toMatch(
      /<input type="range"[^>]*aria-label="Comparar la web gratis y con Premium"/,
    )
    expect(markup.match(/class="perks__(layer|cut)" aria-hidden="true"/g)).toHaveLength(2)
  })
})

describe('Las guías son de Torre', () => {
  it('una sola invitación, al Discord, y los tres canales', () => {
    const markup = html(<Author live={{ live: false }} />)
    expect(markup.match(new RegExp(social('discord').href, 'g'))).toHaveLength(1)
    for (const key of ['twitch', 'kick', 'youtube'] as const) {
      expect(markup).toContain(`href="${social(key).href}"`)
    }
  })

  it('sin directo, un aviso pequeño; en directo, el titular', () => {
    expect(html(<Author live={{ live: false }} />)).toContain('Ahora no está en directo.')
    const live = html(<Author live={{ live: true }} />)
    expect(live).toContain('En directo ahora en Twitch')
    expect(live).not.toContain('Ahora no está en directo.')
  })
})

// Portada e índices (src/globals/IndexTexts.ts): lo que Torre escribe en el panel sale en la portada.
describe('la portada con los textos de Torre', () => {
  const texts = resolveIndexTexts({
    home: {
      areas: { title: 'Lo que hay', questsText: 'Otra frase.', dofusText: 'Otra de Dofus.' },
      tour: { title: 'Así es', step2: { title: 'Copiar', text: 'Un clic.' }, more: 'Ir' },
      checklists: { title: 'Listas', lead: 'Otra entradilla.' },
      author: { title: 'De Torre', join: 'Ven al Discord', offlineTitle: 'Descansando.' },
    },
  })
  const settings = resolveSiteSettings({
    socials: { discord: { url: 'https://discord.gg/otro' }, kick: { handle: 'otro' } },
  })

  it('Qué vas a encontrar', () => {
    const markup = html(<Areas counts={{ guides: 2, achievements: 1 }} texts={texts.home.areas} />)
    expect(markup).toMatch(/<h2[^>]*>Lo que hay<\/h2>/)
    expect(markup).toContain(' logro. Otra frase.')
    expect(markup).toContain('Otra de Dofus.')
  })

  it('Una guía para cada misión', () => {
    const markup = html(<GuideTour texts={texts.home.tour} />)
    expect(markup).toMatch(/<h2[^>]*>Así es<\/h2>/)
    expect(markup).toContain('<h3>Copiar</h3><p>Un clic.</p>')
    expect(markup).toContain('<h3>Lo que hace falta, arriba del todo</h3>')
    expect(markup).toMatch(/>Ir<svg/)
  })

  it('las checklists', () => {
    const markup = html(
      <Lineup
        sheets={{ 'lista-ocre': { kind: 'souls', souls: [] } }}
        texts={texts.home.checklists}
      />,
    )
    expect(markup).toMatch(/<h2[^>]*>Listas<\/h2>/)
    expect(markup).toContain('Otra entradilla.')
  })

  it('Torre, con sus redes', () => {
    const markup = html(
      <Author live={{ live: false }} texts={texts.home.author} socials={settings.socials} />,
    )
    expect(markup).toMatch(/<h2[^>]*>De Torre<\/h2>/)
    expect(markup).toContain('Ven al Discord')
    expect(markup).toContain('<strong>Descansando.</strong> Emite en Twitch y en Kick')
    expect(markup).toContain('href="https://discord.gg/otro"')
    expect(markup).toContain('otro · directos')
  })

  it('sin textos guardados, la portada de siempre', () => {
    const plain = resolveIndexTexts(null).home
    expect(html(<GuideTour texts={plain.tour} />)).toBe(html(<GuideTour />))
    expect(html(<Author live={{ live: false }} texts={plain.author} />)).toBe(
      html(<Author live={{ live: false }} />),
    )
  })
})
