import { describe, expect, it } from 'vitest'

import { redirectResolver } from '@/lib/redirects/slug-redirects'

import {
  isPlaceholderHref,
  ownSitePath,
  servedPath,
  resolveSiteLink,
  siteLinkHref,
  withRedirects,
  withSiteLinks,
} from '@/lib/site/site-links'

// Los enlaces de Torre a su propia web (torrentearcano.com/<ruta>), en cualquier texto que se
// pinte: relativos si este sitio sirve esa ruta (una página publicada, una ruta propia o una
// URL de la tabla de redirecciones) y, si pasa por una redirección que sabemos, directos a la
// página final. Si no llevan a nada que este sitio sirva (desde el cambio de dominio,
// Squarespace es esta misma web), se pintan como texto, sin enlace.

const live = (slug: string) => ['la-eterna-cosecha', 'aviso-legal'].includes(slug)

describe('ownSitePath', () => {
  it('reconoce la web de Torre con y sin www, en http y https, y las rutas relativas', () => {
    expect(ownSitePath('https://www.torrentearcano.com/emotes')).toBe('/emotes')
    expect(ownSitePath('https://torrentearcano.com/emotes?x=1#paso')).toBe('/emotes?x=1#paso')
    expect(ownSitePath('http://www.torrentearcano.com')).toBe('/')
    expect(ownSitePath('/emotes')).toBe('/emotes')
  })

  it('lo demás no es la web de Torre', () => {
    expect(ownSitePath('https://www.youtube.com/watch?v=x')).toBeNull()
    expect(ownSitePath('https://tienda.torrentearcano.com/x')).toBeNull()
    expect(ownSitePath('//www.torrentearcano.com/x')).toBeNull()
    expect(ownSitePath('#arriba')).toBeNull()
    expect(ownSitePath('mailto:torre@torrentearcano.com')).toBeNull()
    expect(ownSitePath('no es una url')).toBeNull()
  })
})

describe('servedPath', () => {
  it('lo publicado, la portada y las rutas propias', () => {
    expect(servedPath('/la-eterna-cosecha', live)).toBe('page')
    expect(servedPath('/La-Eterna-Cosecha/', live)).toBe('page')
    expect(servedPath('/', live)).toBe('route')
    expect(servedPath('/metalogros#zona', live)).toBe('route')
    expect(servedPath('/buscar?q=ocre', live)).toBe('route')
  })

  it('las URL de la tabla de redirecciones: las que llevan a otra página y las 410', () => {
    expect(servedPath('/metalogro-alineamiento', live)).toBe('redirect')
    expect(servedPath('/cart', live)).toBe('gone')
  })

  it('lo que el sitio no tiene, ni las subrutas de Squarespace', () => {
    expect(servedPath('/emote-sealar-con-el-dedo', live)).toBeNull()
    expect(servedPath('/s/guia.pdf', live)).toBeNull()
  })
})

describe('resolveSiteLink', () => {
  it('un enlace absoluto a una página que este sitio sirve pasa a relativo', () => {
    expect(resolveSiteLink('https://www.torrentearcano.com/la-eterna-cosecha', live)).toBe(
      '/la-eterna-cosecha',
    )
    expect(resolveSiteLink('https://torrentearcano.com/aviso-legal#cookies', live)).toBe(
      '/aviso-legal#cookies',
    )
    expect(resolveSiteLink('https://www.torrentearcano.com/', live)).toBe('/')
  })

  it('uno que no sirve no es un enlace: no hay destino, ni en Squarespace, que es esta web', () => {
    expect(
      resolveSiteLink('https://www.torrentearcano.com/emote-sealar-con-el-dedo', live),
    ).toBeNull()
    expect(resolveSiteLink('https://torrentearcano.com/emote-bailar', live)).toBeNull()
    expect(resolveSiteLink('/emote-bailar?a=1', live)).toBeNull()
  })

  it('una subruta no es una página del sitio: se deja como Torre la escribió', () => {
    expect(resolveSiteLink('/s/guia.pdf', live)).toBe('/s/guia.pdf')
    expect(resolveSiteLink('https://www.torrentearcano.com/api/media/file/a.png', live)).toBe(
      'https://www.torrentearcano.com/api/media/file/a.png',
    )
  })

  it('un archivo en la raíz (/algo.pdf, /favicon.ico) no es una página: se deja tal cual', () => {
    expect(resolveSiteLink('/algo.pdf', live)).toBe('/algo.pdf')
    expect(resolveSiteLink('https://www.torrentearcano.com/favicon.ico', live)).toBe(
      'https://www.torrentearcano.com/favicon.ico',
    )
  })

  it('una URL que aquí responde 410 tampoco es un enlace', () => {
    expect(resolveSiteLink('https://www.torrentearcano.com/cart', live)).toBeNull()
    expect(resolveSiteLink('/frambuesa', live)).toBeNull()
  })

  it('lo que no lleva a la web de Torre no se toca', () => {
    for (const href of ['https://www.youtube.com/watch?v=x', '#arriba', 'mailto:a@b.es']) {
      expect(resolveSiteLink(href, live)).toBe(href)
    }
  })
})

describe('siteLinkHref (importador e informe)', () => {
  it('lo que no lleva a nada conserva su dirección de la web de siempre, para contarlo', () => {
    expect(siteLinkHref('/emote-bailar?a=1', live)).toBe(
      'https://www.torrentearcano.com/emote-bailar?a=1',
    )
    expect(siteLinkHref('https://www.torrentearcano.com/cart', live)).toBe(
      'https://www.torrentearcano.com/cart',
    )
  })

  it('lo que el sitio sirve va relativo, y por su destino si pasa por una redirección', () => {
    expect(siteLinkHref('https://www.torrentearcano.com/la-eterna-cosecha', live)).toBe(
      '/la-eterna-cosecha',
    )
    expect(siteLinkHref('/metalogro-alineamiento', live)).toBe('/metalogros#alineamiento')
  })
})

describe('isPlaceholderHref', () => {
  it('las coordenadas que Squarespace enlazó a «#» en la web de Torre, absolutas o ya relativas', () => {
    expect(isPlaceholderHref('https://www.torrentearcano.com/seis-pies-bajo-tierra#')).toBe(true)
    expect(isPlaceholderHref('/seis-pies-bajo-tierra#')).toBe(true)
    expect(isPlaceholderHref('https://www.torrentearcano.com/seis-pies-bajo-tierra#paso')).toBe(
      false,
    )
    expect(isPlaceholderHref('https://www.youtube.com/#')).toBe(false)
  })
})

/** Un párrafo de Lexical con un enlace. */
const link = (url: string, linkType: 'custom' | 'internal' = 'custom', type = 'link') => ({
  type,
  fields: { url, linkType, newTab: false },
  children: [{ type: 'text', text: 'aquí' }],
})
const richText = (...children: unknown[]) => ({
  root: { type: 'root', children: [{ type: 'paragraph', children }] },
})

describe('withSiteLinks', () => {
  it('cambia los enlaces de Torre del texto rico allí donde estén, sin tocar el original', () => {
    const doc = {
      title: 'https://www.torrentearcano.com/la-eterna-cosecha',
      intro: richText(link('https://www.torrentearcano.com/la-eterna-cosecha')),
      blocks: [
        { blockType: 'step', content: richText(link('/emote-bailar', 'custom', 'autolink')) },
        { blockType: 'text', content: richText(link('https://www.youtube.com/watch?v=x')) },
      ],
    }
    const before = structuredClone(doc)
    const out = withSiteLinks(doc, live)
    expect(out.intro.root.children[0]!.children[0]).toMatchObject({
      fields: { url: '/la-eterna-cosecha' },
    })
    // Una ruta que el sitio no sirve no es un enlace: queda su texto.
    expect(out.blocks[0]!.content.root.children[0]!.children).toEqual([
      { type: 'text', text: 'aquí' },
    ])
    expect(out.blocks[1]).toBe(doc.blocks[1])
    // Solo los nodos de enlace: un texto suelto con una URL no es un enlace.
    expect(out.title).toBe(doc.title)
    expect(doc).toEqual(before)
  })

  it('un enlace interno a otra guía no es una URL: se queda como está', () => {
    const internal = { ...link(''), fields: { linkType: 'internal', doc: { value: 3 } } }
    const doc = richText(internal)
    expect(withSiteLinks(doc, live)).toBe(doc)
  })

  it('sin enlaces que cambiar devuelve el mismo objeto', () => {
    const doc = { intro: richText(link('https://www.youtube.com/watch?v=x')), n: 3, at: null }
    expect(withSiteLinks(doc, live)).toBe(doc)
  })
})

// Los enlaces que pasan por una redirección conocida van directos a la página final.
const redirects = new Map([
  ['alla-bajo-la-montaa', 'alla-bajo-la-montana'],
  ['viejo', 'medio'],
  ['medio', 'la-eterna-cosecha'],
  ['bucle-a', 'bucle-b'],
  ['bucle-b', 'bucle-a'],
  ['huerfano', 'pagina-despublicada'],
])
const redirect = redirectResolver(redirects)
const liveSlugs = new Set([
  'la-eterna-cosecha',
  'aviso-legal',
  'alla-bajo-la-montana',
  ...redirects.keys(),
])
const liveWithRedirects = withRedirects((slug) => liveSlugs.has(slug), redirect)

describe('resolveSiteLink con redirecciones', () => {
  it('una dirección cambiada va directa a la nueva, con su ancla', () => {
    expect(
      resolveSiteLink('https://www.torrentearcano.com/alla-bajo-la-montaa', liveWithRedirects),
    ).toBe('/alla-bajo-la-montana')
    expect(resolveSiteLink('/alla-bajo-la-montaa#paso-2', liveWithRedirects)).toBe(
      '/alla-bajo-la-montana#paso-2',
    )
  })

  it('sigue la cadena hasta el final', () => {
    expect(resolveSiteLink('/viejo', liveWithRedirects)).toBe('/la-eterna-cosecha')
  })

  it('una URL antigua de la tabla va al ancla de su destino, no a la redirección', () => {
    expect(
      resolveSiteLink('https://www.torrentearcano.com/metalogro-alineamiento', liveWithRedirects),
    ).toBe('/metalogros#alineamiento')
    expect(resolveSiteLink('/metalogro-alineamiento', live)).toBe('/metalogros#alineamiento')
  })

  it('la redirección también se pasa como tercer argumento', () => {
    expect(resolveSiteLink('/alla-bajo-la-montaa', (slug) => liveSlugs.has(slug), redirect)).toBe(
      '/alla-bajo-la-montana',
    )
  })

  it('una cadena que da la vuelta, o que acaba en algo que no se sirve, no es un enlace', () => {
    expect(resolveSiteLink('/bucle-a', liveWithRedirects)).toBeNull()
    expect(resolveSiteLink('/huerfano', liveWithRedirects)).toBeNull()
  })

  it('un enlace a una página publicada sigue como antes', () => {
    expect(
      resolveSiteLink('https://www.torrentearcano.com/la-eterna-cosecha', liveWithRedirects),
    ).toBe('/la-eterna-cosecha')
    expect(resolveSiteLink('/aviso-legal#cookies', liveWithRedirects)).toBe('/aviso-legal#cookies')
  })
})

describe('withSiteLinks con enlaces muertos y redirecciones', () => {
  it('un enlace que no lleva a nada se pinta como su texto, sin el nodo de enlace', () => {
    const doc = richText(
      { type: 'text', text: 'ver ' },
      link('https://www.torrentearcano.com/metalogro-krosmoz'),
      { type: 'text', text: ' y ' },
      link('https://www.torrentearcano.com/la-eterna-cosecha'),
    )
    const out = withSiteLinks(doc, liveWithRedirects)
    expect(out.root.children[0]!.children).toEqual([
      { type: 'text', text: 'ver ' },
      { type: 'text', text: 'aquí' },
      { type: 'text', text: ' y ' },
      expect.objectContaining({
        type: 'link',
        fields: expect.objectContaining({ url: '/la-eterna-cosecha' }),
      }),
    ])
    expect(doc.root.children[0]!.children).toHaveLength(4)
  })

  it('un enlace a una URL que responde 410 también queda como texto', () => {
    const out = withSiteLinks(richText(link('https://www.torrentearcano.com/frambuesa')), live)
    expect(out.root.children[0]!.children).toEqual([{ type: 'text', text: 'aquí' }])
  })

  it('un enlace a una dirección cambiada apunta a la página final', () => {
    const out = withSiteLinks(richText(link('/alla-bajo-la-montaa')), liveWithRedirects)
    expect(out.root.children[0]!.children[0]).toMatchObject({
      fields: { url: '/alla-bajo-la-montana' },
    })
  })
})
