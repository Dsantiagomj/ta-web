import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Hero } from '@/components/home/Hero'
import { HeroOptions } from '@/components/home/HeroResults'
import { LiveStrip } from '@/components/home/LiveStrip'
import { resolveIndexTexts, resolveSiteSettings } from '@/lib/site-copy/resolve'

const hero = () => renderToStaticMarkup(<Hero />)

describe('el hero de la portada', () => {
  it('el h1 lleva qué es y el nombre, y debajo la frase', () => {
    const markup = hero()
    expect(markup).toMatch(
      /<h1[^>]*><span class="hero__eyebrow">Guías de Dofus en español<\/span> <span class="hero__name"[^>]*>Torrente Arcano<\/span><\/h1>/,
    )
    expect(markup).toContain(
      'Misiones, logros y Dofus explicados paso a paso, con capturas y coordenadas para copiar en el chat.',
    )
  })

  // Con Montserrat el nombre siempre ocupa dos líneas; el respaldo ajustado de next/font es
  // más estrecho en el 700 y lo dejaba en una, así que al llegar la fuente todo lo de debajo
  // bajaba 46 px (CLS en Lighthouse). Una palabra por línea con las dos fuentes.
  it('el nombre va una palabra por línea con cualquier fuente', () => {
    const css = readFileSync('src/components/home/home.css', 'utf8')
    const rule = css.match(/\.hero__name\s*\{([^}]*)\}/)?.[1] ?? ''
    expect(rule).toMatch(/display:\s*block/)
    expect(rule).toMatch(/width:\s*min-content/)
  })

  it('Torre pregunta qué misión estás haciendo, y la pregunta es la etiqueta del campo', () => {
    const markup = hero()
    expect(markup).toMatch(
      /<label[^>]*for="buscar-mision"[^>]*>¿Qué misión estás haciendo\?<\/label>/,
    )
    expect(markup).toMatch(
      /srcSet="[^"]*torre-pregunta-172\.webp 172w, [^"]*torre-pregunta-344\.webp 344w"/i,
    )
  })

  it('el campo es un combobox cerrado que, sin JavaScript, busca en /buscar', () => {
    const markup = hero()
    expect(markup).toMatch(/<form[^>]*role="search"[^>]*aria-label="Buscar una misión"/)
    expect(markup).toContain('action="/buscar"')
    expect(markup).not.toContain('torrentearcano.com')
    const input = markup.match(/<input[^>]*id="buscar-mision"[^>]*>/)![0]
    expect(input).toContain('role="combobox"')
    expect(input).toContain('type="text"')
    expect(input).toContain('aria-autocomplete="list"')
    expect(input).toContain('aria-expanded="false"')
    expect(input).toContain('aria-controls="buscar-mision-lista"')
    expect(input).toContain('name="q"')
    // El estado para el lector de pantalla está siempre en el DOM.
    expect(markup).toMatch(/<p class="sr-only" role="status"><\/p>/)
  })

  it('la isla es la imagen principal: prioridad alta, AVIF y WebP, y sin carga diferida', () => {
    const isle = hero().match(
      /<picture[^>]*>(?:(?!<\/picture>).)*hero__isle(?:(?!<\/picture>).)*<\/picture>/,
    )![0]
    expect(isle).toContain('type="image/avif"')
    expect(isle).toContain('fetchPriority="high"')
    expect(isle).not.toContain('loading="lazy"')
  })

  it('los seis Dofus primordiales flotan alrededor, decorativos', () => {
    const art = hero().match(/<div class="hero__art" aria-hidden="true">.*<\/div>/)![0]
    expect(art.match(/class="orb"/g)).toHaveLength(6)
  })
})

describe('la franja del directo', () => {
  it('solo aparece en directo, y enlaza al canal de Twitch', () => {
    expect(renderToStaticMarkup(<LiveStrip live={{ live: false }} />)).toBe('')
    const markup = renderToStaticMarkup(<LiveStrip live={{ live: true }} />)
    expect(markup).toContain('Torre está en directo')
    expect(markup).toContain('href="https://www.twitch.tv/torrentearcano"')
  })

  // Prototipo A, «Franja» (https://ta-prototipos.netlify.app/directo/): la cara de Torre, el
  // titular, el título del directo en una línea y el botón violeta de Twitch.
  it('lleva la cara de Torre, decorativa, y el botón «Ver directo» con el icono de Twitch', () => {
    const markup = renderToStaticMarkup(<LiveStrip live={{ live: true }} />)
    const face = markup.match(/<img [^>]*>/)?.[0] ?? ''
    expect(face).toContain('alt=""')
    expect(face).toContain('src="/img/torre/avatar.webp"')
    expect(face).toContain('width="40" height="40"')
    expect(markup).toMatch(
      /<span class="live__go"><svg[^>]*>.*?<\/svg><span>Ver<span class="live__more"> directo<\/span><\/span><\/span>/,
    )
    // Sin «Twitch · canal»: lo dicen el botón y su icono.
    expect(markup).not.toContain('Twitch · ')
  })

  it('el título del directo va tal cual, sin comillas; sin título, solo el titular', () => {
    const titled = renderToStaticMarkup(
      <LiveStrip live={{ live: true, title: '[DOFUS 3] MISIONES OSAVORA' }} />,
    )
    expect(titled).toContain('<span class="live__title">[DOFUS 3] MISIONES OSAVORA</span>')
    expect(titled).not.toContain('«')
    expect(renderToStaticMarkup(<LiveStrip live={{ live: true }} />)).not.toContain('live__title')
  })
})

describe('las opciones de la búsqueda de la portada', () => {
  const entry = (type: 'mision' | 'logro', name: string) => ({ type, name, href: `/${name}` })
  const options = (groups: Parameters<typeof HeroOptions>[0]['groups'], active = -1) =>
    renderToStaticMarkup(
      <ul role="listbox">
        <HeroOptions
          groups={groups}
          query="ocre"
          active={active}
          onActive={() => {}}
          onPick={() => {}}
        />
      </ul>,
    )

  it('con un solo grupo, las opciones van sueltas, sin título', () => {
    const markup = options([{ type: 'mision', items: [entry('mision', 'ocre-a')] }])
    expect(markup).not.toContain('role="group"')
    expect(markup).toContain('id="buscar-mision-o0"')
  })

  it('con misiones y logros, cada grupo lleva su título y la cuenta sigue de uno a otro', () => {
    const markup = options(
      [
        { type: 'logro', items: [entry('logro', 'ocre-de-ambar')] },
        { type: 'mision', items: [entry('mision', 'ocre-a'), entry('mision', 'ocre-b')] },
      ],
      2,
    )
    expect(markup.match(/role="group"/g)).toHaveLength(2)
    expect(markup).toContain('aria-labelledby="buscar-mision-g-logro"')
    expect(markup).toMatch(/id="buscar-mision-g-logro"[^>]*>Logros</)
    expect(markup).toMatch(/id="buscar-mision-g-mision"[^>]*>Misiones</)
    // Las flechas recorren las tres seguidas: la tercera es la activa.
    expect(markup).toMatch(/id="buscar-mision-o2" role="option" aria-selected="true"/)
  })
})

describe('el peso de la isla de la portada', () => {
  const island = readFileSync('src/components/home/HeroSearch.tsx', 'utf8')

  it('el motor y las filas llegan con import(), nunca en el JavaScript inicial', () => {
    expect(island).toMatch(/import\('\.\/HeroResults'\)/)
    expect(island).not.toMatch(
      /^import (?!type )[^\n]*from '(@\/components\/site\/(search|SearchList)|\.\/HeroResults)'/m,
    )
    expect(island).not.toMatch(/from '\.\/strings'/)
  })
})

describe('el hero y el directo con los textos de Torre', () => {
  it('el hero pinta lo que escribió en «Portada e índices»', () => {
    const texts = resolveIndexTexts({
      home: { eyebrow: 'Otra cosa', title: 'Otro nombre', lead: 'Otra frase.', question: '¿Y tú?' },
    }).home
    const markup = renderToStaticMarkup(<Hero texts={texts} />)
    expect(markup).toContain('<span class="hero__eyebrow">Otra cosa</span>')
    expect(markup).toMatch(/<span class="hero__name"[^>]*>Otro nombre<\/span>/)
    expect(markup).toContain('Otra frase.')
    expect(markup).toMatch(/<label[^>]*for="buscar-mision"[^>]*>¿Y tú\?<\/label>/)
  })

  it('el directo enlaza su Twitch y dice su nombre', () => {
    const { twitch } = resolveSiteSettings({
      socials: { twitch: { url: 'https://www.twitch.tv/otro', handle: 'otro' } },
    }).socials
    const markup = renderToStaticMarkup(<LiveStrip live={{ live: true }} twitch={twitch} />)
    expect(markup).toContain('href="https://www.twitch.tv/otro"')
  })
})

describe('el aviso de Torre en la portada', () => {
  const notice = {
    id: 'k3x9a',
    text: '¡Ya están disponibles las misiones de La Fuente!',
    link: { url: '/la-fuente', label: 'Ver misiones' },
    endsAt: '2026-12-17T00:00:00.000Z',
  }

  it('sin aviso no hay bocadillo', () => {
    expect(hero()).not.toContain('ask-news')
  })

  it('va sobre su pregunta, fuera del formulario: el texto, el enlace y el botón de cerrar', () => {
    const markup = renderToStaticMarkup(<Hero notice={notice} />)
    const aside = markup.match(/<aside class="ask-news"[^>]*>[\s\S]*?<\/aside>/)?.[0] ?? ''
    expect(aside).toContain('aria-label="Aviso de Torre"')
    expect(aside).toContain('¡Ya están disponibles las misiones de La Fuente!')
    expect(aside).toMatch(/<a class="ask-news__go" href="\/la-fuente">Ver misiones/)
    expect(aside).not.toContain('target="_blank"')
    expect(aside).toMatch(/<button type="button" class="notice__x" aria-label="Cerrar el aviso"/)
    expect(markup.indexOf('ask-news')).toBeLessThan(markup.indexOf('<form'))
  })

  it('quien ya lo cerró no lo ve: la regla que lo esconde va con el aviso', () => {
    const markup = renderToStaticMarkup(<Hero notice={notice} />)
    expect(markup).toContain(
      '<style>html[data-notice-closed="k3x9a"] .ask-news{display:none}</style>',
    )
  })

  it('un enlace a otra web se abre en otra pestaña y lo avisa', () => {
    const markup = renderToStaticMarkup(
      <Hero notice={{ ...notice, link: { url: 'https://www.youtube.com/@x', label: 'Verlo' } }} />,
    )
    expect(markup).toMatch(
      /<a class="ask-news__go" href="https:\/\/www.youtube.com\/@x" target="_blank"/,
    )
  })

  it('sin enlace, solo el texto', () => {
    const markup = renderToStaticMarkup(<Hero notice={{ ...notice, link: null }} />)
    expect(markup).toContain('ask-news__t')
    expect(markup).not.toContain('ask-news__go')
  })

  // La portada va justa de JavaScript (AGENTS.md, Next rules): la isla de la X solo trae React
  // y la clave, nunca notice.ts con sus textos ni los iconos.
  it('la X es una isla mínima: solo React y el almacenamiento, sin los textos del aviso', () => {
    const source = readFileSync('src/components/home/NoticeClose.tsx', 'utf8')
    const imports = [...source.matchAll(/from '([^']+)'/g)].map((match) => match[1])
    expect(imports).toEqual([
      'react',
      '@/lib/browser-storage/keys',
      '@/lib/browser-storage/storage',
    ])
  })
})
