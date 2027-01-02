import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Author } from '@/components/home/author/Author'
import { GuideTour } from '@/components/home/tour/GuideTour'
import { Lineup } from '@/components/home/lineup/Lineup'
import { Perks } from '@/components/home/perks/Perks'
import { SignUp } from '@/components/home/signup/SignUp'
import { Tools } from '@/components/home/tools/Tools'
import { World } from '@/components/home/world/World'
import { HomeNews } from '@/components/news/HomeNews'
import { section, social } from '@/components/site/nav'
import { BREEDS } from '@/lib/members/breeds'
import { latestNews, newsDays } from '@/lib/news/news'
import { resolveNavigation } from '@/lib/site-copy/navigation'
import { resolveIndexTexts, resolveSiteSettings } from '@/lib/site-copy/resolve'

const html = (node: React.ReactNode) => renderToStaticMarkup(node)
describe('Lo último en la web', () => {
  it('enseña tres novedades, sin repetir sitio, y lleva a todas', () => {
    const markup = html(<HomeNews />)
    const latest = latestNews(newsDays(), 3)
    expect(latest).toHaveLength(3)
    for (const { title, href, text } of latest)
      for (const piece of [title, `href="${href}"`, text]) expect(markup).toContain(piece)
    expect(markup.match(/<li/g)).toHaveLength(3)
    expect(markup).toContain('href="/novedades"')
    // Va bajo la portada: nada suyo se pide al cargar.
    expect(markup.match(/<img /g)).toHaveLength(markup.match(/loading="lazy"/g)!.length)
  })
})

describe('Todas las guías', () => {
  const art = { src: '/media/pnj.webp', width: 358, height: 720 }
  const guides = [{ title: 'Aquí huele a gas', slug: 'aqui-huele-a-gas' }]
  const zones = [
    { anchor: 'astrub', name: 'Astrub', art, guides },
    { anchor: 'isla-de-frigost', name: 'Isla de Frigost', guides: [] },
    { anchor: 'incarnam', name: 'Incarnam', guides: [] },
  ]
  const markup = html(<World zones={zones} />)

  it('cada zona abre su ficha: sin JavaScript están todas en el HTML, con sus enlaces', () => {
    for (const { anchor, name } of zones) {
      expect(markup).toContain(`role="tabpanel" id="wzp-${anchor}" aria-labelledby="wz-${anchor}"`)
      expect(markup).toContain(`<h3>${name}</h3>`)
      expect(markup).toContain(`href="/metalogros#${anchor}"`)
    }
    expect(markup.match(/ data-on=""/g)).toHaveLength(1)
    expect(markup).toContain('<a href="/aqui-huele-a-gas">Aquí huele a gas</a>')
  })

  it('el mapamundi es decorativo; las que tienen su mapa no llevan letrero en él', () => {
    expect(markup).toMatch(/class="world__sky" aria-hidden="true"/)
    const pins = [...markup.matchAll(/data-pin="([^"]+)"/g)].map(([, anchor]) => anchor)
    expect(pins).toEqual(['astrub', 'isla-de-frigost'])
    expect(markup).toMatch(/data-of="incarnam"[^>]*class="world__own"/)
  })

  it('ningún mapa se pide al cargar la página: los enciende su isla', () => {
    const sky = markup.slice(markup.indexOf('world__sky'), markup.indexOf('world__in'))
    expect(sky).toContain('data-src=')
    expect(sky).not.toMatch(/ src(set)?=/i)
  })

  it('lleva a las guías de Dofus solo si están en el menú, y siempre a todas', () => {
    const hidden = resolveNavigation({ sections: [{ key: 'dofus', visible: false }] }).sections
    const without = html(<World zones={zones} sections={hidden} />)
    expect(markup).toContain(`href="${section('dofus').href}"`)
    expect(without).not.toContain(`href="${section('dofus').href}"`)
    for (const page of [markup, without]) expect(page).toContain('href="/metalogros"')
  })

  it('una zona sin sus misiones no deja una lista vacía', () => {
    expect(markup.match(/<ul/g)).toHaveLength(1)
  })

  it('sin ninguna zona publicada no hay sección', () => {
    expect(html(<World zones={[]} />)).toBe('')
  })
})

describe('Una guía para cada misión', () => {
  const markup = html(<GuideTour />)

  it('cuatro puntos numerados y la guía de verdad con los mismos números', () => {
    expect(markup).toMatch(/<h2[^>]*>Una guía para cada misión<\/h2>/)
    for (const n of [1, 2, 3, 4]) {
      for (const mark of ['tour-step', 'part', 'note'])
        expect(markup).toContain(`data-${mark}="${n}"`)
    }
    expect(markup.match(/<button/g)).toHaveLength(4)
    expect(markup).toContain('El receptáculo de los Dofus')
  })

  it('no carga los estilos de las guías: el chip de coordenadas es solo dibujo', () => {
    const source = readFileSync('src/components/home/tour/GuideTour.tsx', 'utf8')
    expect(source).not.toMatch(/from '@\/components\/game\/(Coordinates|[A-Z]\w+)'/)
    expect(markup).toContain('[4,-19]')
  })

  it('los números de la guía son decorativos: el texto de los puntos lleva el sentido', () => {
    expect(markup).not.toMatch(/class="spec__mark[^"]*"(?![^>]*aria-hidden="true")/)
  })
})

describe('Crea tu personaje', () => {
  const markup = html(<SignUp />)

  it('todas las clases en sus dos versiones, con una sola parada de tabulador', () => {
    const faces = [...markup.matchAll(/type="radio"[^>]* name="([^"]+)"/g)]
    expect(faces).toHaveLength(BREEDS.length * 2)
    expect(new Set(faces.map(([, name]) => name)).size).toBe(1)
    expect(markup.match(/checked=""/g)).toHaveLength(1)
    expect(markup).toContain('aria-label="Ocra, mujer"')
  })

  it('lleva al registro y a entrar, y no la ve quien ya entró', () => {
    expect(markup).toContain('href="/entrar/registro"')
    expect(markup).toContain('href="/entrar"')
    expect(markup).toMatch(/^<section class="[^"]*\bwhen-out\b/)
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

  it('lo que hace falta sale como en una guía: «Necesitarás», su icono y cuántos', () => {
    const side = markup.slice(markup.indexOf('>Necesitarás<'))
    expect(side).toMatch(
      /^>Necesitarás<\/p><p class="perks__need"><span class="perks__well"><img [^>]*src="\/img\/inicio\/item-361-64\.avif"[^>]*\/><\/span><span><b>2 ×<\/b> Zanahowia<\/span><\/p>/,
    )
    expect(markup).not.toContain('Lista de compras')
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
      areas: { dofusText: 'Otra de Dofus.' },
      tour: { title: 'Así es', step2: { title: 'Copiar', text: 'Un clic.' }, more: 'Ir' },
      checklists: { title: 'Listas', lead: 'Otra entradilla.' },
      author: { title: 'De Torre', join: 'Ven al Discord', offlineTitle: 'Descansando.' },
    },
  })
  const settings = resolveSiteSettings({
    socials: { discord: { url: 'https://discord.gg/otro' }, kick: { handle: 'otro' } },
  })

  it('Todas las guías', () => {
    const zones = [{ anchor: 'astrub', name: 'Astrub', guides: [] }]
    const { dofusText } = texts.home.areas
    expect(html(<World zones={zones} dofusText={dofusText} />)).toContain('Otra de Dofus.')
  })

  it('Una guía para cada misión', () => {
    const markup = html(<GuideTour texts={texts.home.tour} />)
    expect(markup).toMatch(/<h2[^>]*>Así es<\/h2>/)
    expect(markup).toContain('<b>Copiar</b><span>Un clic.</span>')
    expect(markup).toContain('<b>Lo que hace falta, arriba del todo</b>')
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
