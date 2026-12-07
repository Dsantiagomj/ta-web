// La parte pura de la auditoría de enlaces (pnpm links:audit): saca de cada página rastreada
// lo que importa (título, filas de «Prerrequisitos», enlaces, textos sueltos y nombres entre
// «…») y decide qué falta por enlazar. Sin red ni disco: lo prueba tests/unit/links-audit.test.ts.
import { Window } from 'happy-dom'

import { titleKey } from '@/lib/site/title-links'

export type Category =
  | 'prerrequisito'
  | 'mencion'
  | 'cita'
  | 'enlace-redireccion'
  | 'enlace-roto'
  | 'enlace-location-doble'
  | 'sin-comprobar'

export interface AuditRow {
  categoria: Category
  pagina: string
  texto: string
  destino: string
  contexto: string
}

export interface PageFacts {
  path: string
  title: string
  prereqs: { text: string; href: string | null }[]
  links: { href: string; text: string }[]
  leaves: { text: string; where: string }[]
  quotes: { text: string; where: string }[]
  linkedTexts: string[]
}

// happy-dom en un solo proceso se queda sin memoria con unos 1600 documentos: sin JS, CSS ni
// estilos calculados, y una ventana nueva cada 100 páginas.
const BATCH = 100

export function createParser() {
  let window: Window | undefined
  let parsed = 0
  return (html: string): Document => {
    if (!window || parsed >= BATCH) {
      if (window) void window.happyDOM.close()
      window = new Window({
        settings: {
          disableJavaScriptEvaluation: true,
          disableJavaScriptFileLoading: true,
          disableCSSFileLoading: true,
          disableIframePageLoading: true,
          disableComputedStyleRendering: true,
        },
      })
      parsed = 0
    }
    parsed++
    return new window.DOMParser().parseFromString(html, 'text/html') as unknown as Document
  }
}

const LEAF_SELECTOR = 'span,li,strong,b,h3,h4,p,td,em'

// Dónde está un texto dentro de la página: las secciones de la cabecera de la guía, su cuerpo
// o, si no, la clase del contenedor (la ficha, el panel de la checklist…).
function whereIs(el: Element): string {
  const section = el.closest('section[aria-labelledby]')?.getAttribute('aria-labelledby') ?? ''
  if (section.endsWith('-pre')) return 'cabecera: prerrequisitos'
  if (section.endsWith('-nec')) return 'cabecera: necesitaras'
  if (section.endsWith('-rec')) return 'cabecera: recompensas'
  if (el.closest('.guide-body,.logro__prose,.step,.steps')) return 'cuerpo'
  const cls = el.closest('[class]')?.getAttribute('class')?.split(' ')[0]
  return cls ? `otro: ${cls}` : 'otro'
}

export function extractPage(doc: Document, path: string): PageFacts {
  const main = doc.querySelector('main') ?? doc.body
  const title = doc.querySelector('h1')?.textContent?.trim() ?? ''
  const prereqs = [...main.querySelectorAll('section[aria-labelledby$="-pre"] li')].map((li) => ({
    text: (li.textContent ?? '').trim(),
    href: li.querySelector('a')?.getAttribute('href') ?? null,
  }))
  const links = [...main.querySelectorAll('a[href]')].map((a) => ({
    href: a.getAttribute('href') ?? '',
    text: (a.textContent ?? '').trim().slice(0, 80),
  }))
  const leaves: PageFacts['leaves'] = []
  const quotes: PageFacts['quotes'] = []
  const seenQuote = new Set<string>()
  for (const el of main.querySelectorAll(LEAF_SELECTOR)) {
    if (el.closest('a, nav, h1')) continue
    const text = (el.textContent ?? '').trim()
    for (const m of text.matchAll(/«([^»]{3,80})»/g)) {
      if (seenQuote.has(m[1])) continue
      seenQuote.add(m[1])
      quotes.push({ text: m[1], where: whereIs(el) })
    }
    if (el.querySelector('a')) continue
    if (text.length >= 4 && text.length <= 90) leaves.push({ text, where: whereIs(el) })
  }
  // Un nombre entre «…» que ningún elemento de arriba contiene (texto suelto de un div).
  for (const m of (main.textContent ?? '').matchAll(/«([^»]{3,80})»/g)) {
    if (!seenQuote.has(m[1])) {
      seenQuote.add(m[1])
      quotes.push({ text: m[1], where: 'otro' })
    }
  }
  return {
    path,
    title,
    prereqs,
    links,
    leaves,
    quotes,
    linkedTexts: [...main.querySelectorAll('a')].map((a) => titleKey(a.textContent ?? '')),
  }
}

// Los títulos de las páginas rastreadas, por su clave: dos páginas pueden compartir título.
function titleIndex(pages: PageFacts[]): Map<string, string[]> {
  const byKey = new Map<string, string[]>()
  for (const page of pages) {
    const key = titleKey(page.title)
    if (key) byKey.set(key, [...(byKey.get(key) ?? []), page.path])
  }
  return byKey
}

const MAX_WORDS = 14
const otherPage = (paths: string[] | undefined, self: string) => paths?.find((p) => p !== self)

// El título de otra página que es el texto entero o, con dos palabras o más, aparece entero
// dentro. Gana el más largo, como en el sitio (titleLinks.within).
function titleIn(text: string, byKey: Map<string, string[]>, self: string) {
  const words = titleKey(text).split(' ').filter(Boolean)
  for (let size = Math.min(words.length, MAX_WORDS); size >= 1; size--) {
    if (size === 1 && words.length > 1) break
    for (let start = 0; start + size <= words.length; start++) {
      const key = words.slice(start, start + size).join(' ')
      const target = otherPage(byKey.get(key), self)
      if (target) return { key, target, exact: size === words.length }
    }
  }
  return undefined
}

/** Categorías 1 a 3: lo que nombra una página publicada y no lleva a ella. */
export function findUnlinked(pages: PageFacts[]): AuditRow[] {
  const byKey = titleIndex(pages)
  const rows: AuditRow[] = []
  for (const page of pages) {
    const preKeys = new Set(page.prereqs.map((r) => titleKey(r.text)))
    for (const row of page.prereqs) {
      if (row.href) continue
      const hit = titleIn(row.text, byKey, page.path)
      if (hit) {
        rows.push({
          categoria: 'prerrequisito',
          pagina: page.path,
          texto: row.text,
          destino: hit.target,
          contexto: hit.exact ? 'título exacto' : 'contiene un título',
        })
      }
    }
    const seen = new Set<string>()
    for (const leaf of page.leaves) {
      const key = titleKey(leaf.text)
      if (seen.has(key) || preKeys.has(key)) continue
      const target = otherPage(byKey.get(key), page.path)
      if (!target) continue
      seen.add(key)
      rows.push({
        categoria: 'mencion',
        pagina: page.path,
        texto: leaf.text,
        destino: target,
        contexto: leaf.where,
      })
    }
    const linked = new Set(page.linkedTexts)
    for (const quote of page.quotes) {
      const key = titleKey(quote.text)
      const target = otherPage(byKey.get(key), page.path)
      if (target && !linked.has(key)) {
        rows.push({
          categoria: 'cita',
          pagina: page.path,
          texto: quote.text,
          destino: target,
          contexto: quote.where,
        })
      }
    }
  }
  return rows
}

export interface OffsiteLink {
  page: string
  text: string
  href: string
  /** La ruta a la que apunta, sin dominio, parámetros ni barra final. */
  target: string
}

const SKIPPED_PREFIXES = ['/_next', '/api', '/admin']

/** Enlaces del propio sitio cuya ruta no está en el sitemap. */
export function findOffsiteLinks(
  pages: PageFacts[],
  sitemapPaths: Set<string>,
  baseUrl: string,
): OffsiteLink[] {
  const host = new URL(baseUrl).hostname.replace(/^www\./, '')
  const found: OffsiteLink[] = []
  for (const page of pages) {
    for (const link of page.links) {
      let url: URL
      try {
        url = new URL(link.href, new URL(page.path, baseUrl))
      } catch {
        continue
      }
      if (!/^https?:$/.test(url.protocol) || url.hostname.replace(/^www\./, '') !== host) continue
      let target: string
      try {
        target = decodeURI(url.pathname).replace(/\/$/, '') || '/'
      } catch {
        continue
      }
      const raw = url.pathname.replace(/\/$/, '') || '/'
      if (sitemapPaths.has(target) || sitemapPaths.has(raw) || sitemapPaths.has(url.pathname))
        continue
      if (SKIPPED_PREFIXES.some((p) => target === p || target.startsWith(`${p}/`))) continue
      found.push({ page: page.path, text: link.text, href: link.href, target: raw })
    }
  }
  return found
}

export interface TargetResult {
  /** El estado de la primera respuesta, sin seguir la redirección. */
  status: number
  /** Las cabeceras `location` de esa respuesta, una por valor. */
  locations: string[]
  /** El estado al final de la cadena de redirecciones y la ruta donde acaba. */
  finalStatus?: number
  finalPath?: string
}

/** Qué problema es un destino fuera del sitemap; nada si no hay (un 200 directo). */
export function classifyTarget(
  r: TargetResult,
): { categoria: Category; contexto: string } | undefined {
  if (r.status === 404 || r.status === 410) {
    return { categoria: 'enlace-roto', contexto: String(r.status) }
  }
  if (r.status >= 300 && r.status < 400) {
    if (r.locations.length > 1) {
      return {
        categoria: 'enlace-location-doble',
        contexto: `${r.status} ${r.locations.join(' | ')}`,
      }
    }
    if (r.finalStatus === 404 || r.finalStatus === 410) {
      return {
        categoria: 'enlace-roto',
        contexto: `${r.status} -> ${r.finalPath} (${r.finalStatus})`,
      }
    }
    if (r.finalStatus && r.finalStatus >= 200 && r.finalStatus < 300) {
      return { categoria: 'enlace-redireccion', contexto: `${r.status} -> ${r.finalPath}` }
    }
  }
  return undefined
}

const csvCell = (value: string) =>
  /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value

export const CSV_HEADER = 'categoria,pagina,texto,destino,contexto'

export function toCsv(rows: AuditRow[]): string {
  const lines = rows.map((r) =>
    [r.categoria, r.pagina, r.texto, r.destino, r.contexto].map(csvCell).join(','),
  )
  return `${[CSV_HEADER, ...lines].join('\n')}\n`
}

const LABELS: Record<Category, string> = {
  prerrequisito: 'Prerrequisitos sin enlace a una página publicada',
  mencion: 'Menciones en texto plano de una página publicada',
  cita: 'Nombres entre «…» sin enlazar',
  'enlace-redireccion': 'Enlaces que pasan por una redirección',
  'enlace-roto': 'Enlaces rotos (404/410)',
  'enlace-location-doble': 'Redirecciones con la cabecera location duplicada',
  'sin-comprobar': 'Enlaces sin comprobar (sin respuesta)',
}

export function summary(rows: AuditRow[], pages: number): string {
  const lines = [`Auditoría de enlaces: ${pages} páginas rastreadas.`]
  for (const [categoria, label] of Object.entries(LABELS)) {
    lines.push(`- ${label}: ${rows.filter((r) => r.categoria === categoria).length}`)
  }
  return lines.join('\n')
}
