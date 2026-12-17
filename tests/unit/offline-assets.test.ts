import { describe, expect, it } from 'vitest'

import { pageAssets, styleAssets, withOfflineStrip } from '@/lib/offline/assets'

// PREM-14 (S25): de la página de una guía salen los archivos que necesita para leerse sin red.
// Del sitio, sus scripts, estilos, fuentes e imágenes; de otro origen, solo imágenes (Media).
const PAGE = 'https://torrentearcano.com/un-hierro-particular'
const MEDIA = 'https://media.torrentearcano.com'

describe('pageAssets', () => {
  it('saca scripts, estilos, precargas e imágenes, sin repetir y con su tipo', () => {
    const html = `<!DOCTYPE html><html><head>
      <link rel="stylesheet" href="/_next/static/css/app.css" data-precedence="next"/>
      <link rel="preload" href="/_next/static/media/font-x.woff2" as="font" type="font/woff2" crossorigin=""/>
      <link rel="modulepreload" href="/_next/static/chunks/mod.js"/>
      <link rel="icon" href="/favicon.ico"/>
      <script src="/_next/static/chunks/main.js" async=""></script>
      <script src="/_next/static/chunks/main.js" async=""></script>
      <script>self.__next_f.push([1,"x"])</script>
      </head><body>
      <img src="${MEDIA}/paso-1-800x600.webp" alt=""/>
      <img alt="" src='/img/game/mision.webp'>
      <img srcset="${MEDIA}/solo-srcset-400x300.webp 400w, ${MEDIA}/solo-srcset-800x600.webp 800w"/>
      </body></html>`

    expect(pageAssets(html, PAGE)).toEqual([
      { url: 'https://torrentearcano.com/_next/static/css/app.css', kind: 'style' },
      { url: 'https://torrentearcano.com/_next/static/media/font-x.woff2', kind: 'font' },
      { url: 'https://torrentearcano.com/_next/static/chunks/mod.js', kind: 'script' },
      { url: 'https://torrentearcano.com/_next/static/chunks/main.js', kind: 'script' },
      { url: `${MEDIA}/paso-1-800x600.webp`, kind: 'image' },
      { url: 'https://torrentearcano.com/img/game/mision.webp', kind: 'image' },
      { url: `${MEDIA}/solo-srcset-400x300.webp`, kind: 'image' },
    ])
  })

  it('saca las imágenes de url() en los estilos en línea (tras las etiquetas) y decodifica &amp;', () => {
    const html = `<div style="--zone-bg:url(&quot;${MEDIA}/fondo-1600x771.webp&quot;)"></div>
      <img src="/img/a.webp?v=1&amp;w=2"/>`

    expect(pageAssets(html, PAGE)).toEqual([
      { url: 'https://torrentearcano.com/img/a.webp?v=1&w=2', kind: 'image' },
      { url: `${MEDIA}/fondo-1600x771.webp`, kind: 'image' },
    ])
  })

  it('no toma un url() escrito en la prosa ni en el JSON de un script', () => {
    const html = `<p>Escribe url(https://evil.example/a.webp) en el chat.</p>
      <script>self.__next_f.push([1,"url(https://evil.example/b.webp)"])</script>
      <style>.z{background:url(/img/z.webp)}</style>`

    expect(pageAssets(html, PAGE)).toEqual([
      { url: 'https://torrentearcano.com/img/z.webp', kind: 'image' },
    ])
  })

  it('nunca saca la API, datos en línea ni scripts o estilos de otro origen', () => {
    const html = `<script src="https://umami.example/script.js"></script>
      <link rel="stylesheet" href="https://fonts.example/a.css"/>
      <img src="/api/cuenta/avatar?v=3"/>
      <img src="data:image/png;base64,AAAA"/>
      <img src="javascript:alert(1)"/>`

    expect(pageAssets(html, PAGE)).toEqual([])
  })
})

describe('styleAssets', () => {
  it('saca fuentes e imágenes de la hoja, relativas a ella', () => {
    const css = `@font-face{src:url(../media/font-a.woff2) format("woff2")}
      .a{background:url('/img/fondo.webp')}
      .b{background:url("${MEDIA}/x-800x600.webp")}
      .c{background:url(data:image/svg+xml;utf8,<svg/>)}
      .d{background:url(https://evil.example/x.woff2)}`

    expect(styleAssets(css, 'https://torrentearcano.com/_next/static/css/app.css')).toEqual([
      { url: 'https://torrentearcano.com/_next/static/media/font-a.woff2', kind: 'font' },
      { url: 'https://torrentearcano.com/img/fondo.webp', kind: 'image' },
      { url: `${MEDIA}/x-800x600.webp`, kind: 'image' },
    ])
  })
})

describe('withOfflineStrip', () => {
  it('pone el aviso como primer hijo del <body>, una sola vez', () => {
    const html = '<html><head></head><body class="x" data-a="1"><header></header></body></html>'

    const once = withOfflineStrip(html)
    const twice = withOfflineStrip(once)

    expect(once).toMatch(
      /^<html><head><\/head><body class="x" data-a="1"><p class="off-strip" role="status">/,
    )
    expect(once).toContain(
      '<b>Sin conexión.</b> Estás leyendo la copia que guardaste. Se actualiza sola cuando vuelvas a tener internet.',
    )
    expect(once).toContain('</p><header></header>')
    expect(twice).toBe(once)
  })

  it('sin <body> devuelve la página tal cual', () => {
    expect(withOfflineStrip('<p>nada</p>')).toBe('<p>nada</p>')
  })
})
