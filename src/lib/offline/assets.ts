// Los archivos que necesita la copia sin conexión de una página (PREM-14, S25), leídos del HTML y
// de sus hojas de estilo con expresiones regulares: corre en el navegador y en las pruebas sin
// DOM. Del sitio salen scripts, estilos, fuentes e imágenes; de otro origen, solo imágenes
// (Media): un script ajeno nunca se guarda. La API no se guarda nunca.
import { offlineStrings as s } from './strings'

export type AssetKind = 'script' | 'style' | 'font' | 'image'
export type Asset = { url: string; kind: AssetKind }

const TAG = /<(script|link|img)\b([^>]*)>/gi
const ATTR = /([a-z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/gi
const CSS_URL = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/gi
const STYLE_SOURCES = /(\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)'))|<style\b[^>]*>([\s\S]*?)<\/style>/gi
const FONT = /\.(woff2?|ttf|otf)(\?|$)/i
const ENTITIES: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' }

function decode(value: string): string {
  return value.replace(/&(amp|quot|apos|lt|gt|#39);/g, (_, name: string) =>
    name === '#39' ? "'" : ENTITIES[name],
  )
}

function attributes(source: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const match of source.matchAll(ATTR)) {
    found.set(match[1].toLowerCase(), decode(match[3] ?? match[4] ?? match[5] ?? ''))
  }
  return found
}

/** La URL absoluta si se puede guardar: http(s), nunca la API; de otro origen, solo imágenes. */
function allowed(raw: string, base: string, kind: AssetKind, origin: string): string | null {
  let url: URL
  try {
    url = new URL(raw.trim(), base)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.origin === origin) return url.pathname.startsWith('/api/') ? null : url.href
  return kind === 'image' ? url.href : null
}

function collector(base: string, origin: string) {
  const seen = new Set<string>()
  const list: Asset[] = []
  return {
    list,
    add(raw: string | undefined, kind: AssetKind) {
      // Un `\"` es un url() escapado dentro del JSON de un script, no un archivo.
      if (!raw || raw.includes('\\')) return
      const url = allowed(raw, base, kind, origin)
      if (url && !seen.has(url)) {
        seen.add(url)
        list.push({ url, kind })
      }
    },
  }
}

const PRELOAD_KINDS: Record<string, AssetKind> = { style: 'style', script: 'script', font: 'font' }

/** Los archivos de una página: sus etiquetas y las imágenes de url() en los estilos en línea. */
export function pageAssets(html: string, pageUrl: string): Asset[] {
  const origin = new URL(pageUrl).origin
  const found = collector(pageUrl, origin)
  for (const [, tag, rest] of html.matchAll(TAG)) {
    const attrs = attributes(rest)
    const name = tag.toLowerCase()
    if (name === 'script') found.add(attrs.get('src'), 'script')
    else if (name === 'img') {
      found.add(attrs.get('src') ?? attrs.get('srcset')?.trim().split(/\s+/)[0], 'image')
    } else {
      const rel = (attrs.get('rel') ?? '').toLowerCase().split(/\s+/)
      if (rel.includes('stylesheet')) found.add(attrs.get('href'), 'style')
      else if (rel.includes('modulepreload')) found.add(attrs.get('href'), 'script')
      else if (rel.includes('preload')) {
        const kind = PRELOAD_KINDS[(attrs.get('as') ?? '').toLowerCase()]
        if (kind) found.add(attrs.get('href'), kind)
      }
    }
  }
  // Solo los estilos de verdad (atributos style y bloques <style>): un url() escrito en la prosa
  // de la guía o en el JSON de un script no es un archivo de la página.
  for (const [, , double, single, block] of html.matchAll(STYLE_SOURCES)) {
    for (const match of decode(double ?? single ?? block ?? '').matchAll(CSS_URL)) {
      const raw = match[1] ?? match[2] ?? match[3]
      found.add(raw, FONT.test(raw) ? 'font' : 'image')
    }
  }
  return found.list
}

/** Las fuentes e imágenes de una hoja de estilos, relativas a ella. */
export function styleAssets(css: string, cssUrl: string): Asset[] {
  const found = collector(cssUrl, new URL(cssUrl).origin)
  for (const match of css.matchAll(CSS_URL)) {
    const raw = match[1] ?? match[2] ?? match[3]
    found.add(raw, FONT.test(raw) ? 'font' : 'image')
  }
  return found.list
}

const STRIP_CLASS = 'off-strip'
const ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 3l18 18"/><path d="M8.5 6.6A6 6 0 0 1 17.6 10h.4a4 4 0 0 1 2.6 7"/><path d="M17 19H7a4.5 4.5 0 0 1-1.6-8.7"/></svg>'

/**
 * La copia guardada con el aviso «Sin conexión» como primer hijo del <body>: React 19 se salta
 * al hidratar las etiquetas que no son suyas en el <body>, así que el aviso se queda.
 */
export function withOfflineStrip(html: string): string {
  if (html.includes(`<p class="${STRIP_CLASS}"`)) return html
  const strip = `<p class="${STRIP_CLASS}" role="status">${ICON}<span><b>${s.stripLead}</b> ${s.stripBody}</span></p>`
  return html.replace(/<body\b[^>]*>/i, (open) => open + strip)
}
