import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { NextResponse, type NextRequest } from 'next/server'

import { NOINDEX_HEADER, isDevEnvironment } from '@/lib/dev-gate/dev-gate'
import { isBlockedCrawler } from '@/lib/dev-gate/robots'
import { mediaFileRedirect } from '@/lib/media/file-redirect'
import { gonePage } from '@/lib/redirects/gone-page'
import { classifyPath, lookupToken } from '@/lib/redirects/known-slugs'
import { lookupLegacyUrl } from '@/lib/redirects/table'
import { canonicalHostRedirect } from '@/lib/site/canonical-host'
import { CSP_HEADER, carriesCsp, contentSecurityPolicy } from '@/lib/site/csp'
import { siteUrl } from '@/lib/site/origin'
import { MODE_COOKIE, THEME_COOKIE, isFreeTheme, resolveMode } from '@/lib/theme/theme'

// Proxy de Next (antes middleware), en el runtime de Node: lee el entorno en cada
// petición, no al compilar. Sin matcher, para cubrir también los estáticos, la API y el
// panel. Ocho cosas:
// - Los rastreadores de BLOCKED_CRAWLERS (src/lib/dev-gate/robots.ts) reciben 403 en todo
//   salvo robots.txt: robots.txt solo frena a los que lo respetan.
// - Con MEDIA_BASE_URL, /api/media/file/<nombre> responde 301 al archivo en el dominio de R2
//   (src/lib/media/file-redirect.ts): ni Payload ni la base ven la petición.
// - El dominio sin www (torrentearcano.com) responde 301 a la misma ruta en www, el host
//   canónico de NEXT_PUBLIC_SITE_URL.
// - Las URL antiguas de Squarespace (src/lib/redirects/table.ts): redirección directa a la
//   página nueva (301, o 307 en una sección que aún cambia) o 410. La tabla es un Map en
//   memoria: una búsqueda por petición, sin base.
// - Una dirección cambiada (colección redirects) responde 308 a la nueva, con una sola cabecera
//   Location (ver unknownSlugResponse).
// - Una dirección que no es de ninguna página ni de ninguna ruta va a /no-existe, un 404 que no
//   se guarda: /[slug] es ISR y Next guardaría una entrada en disco por cada dirección inventada
//   (src/lib/redirects/known-slugs.ts, classifyPath).
// - En el entorno dev, que es público pero no se indexa: noindex en cada respuesta.
// - La Content-Security-Policy en Report-Only (src/lib/site/csp.ts) en los documentos: aquí y
//   no en next.config porque lleva UMAMI_HOST y SENTRY_DSN, que se leen al ejecutar, no al
//   compilar. El proxy corre antes de la caché de las páginas guardadas (ISR): poner una
//   cabecera no las vuelve dinámicas (tests/e2e/csp.spec.ts).
export async function proxy(request: NextRequest) {
  const response =
    blockedCrawlerResponse(request) ??
    mediaFileResponse(request) ??
    canonicalHostResponse(request) ??
    legacyResponse(request) ??
    (await unknownSlugResponse(request)) ??
    NextResponse.next()
  if (isDevEnvironment(process.env)) response.headers.set('X-Robots-Tag', NOINDEX_HEADER)
  // Solo los documentos: ni redirecciones ni el 403 de un rastreador, ni /_next/static, la API
  // y los archivos (carriesCsp).
  if (!response.headers.has('location') && response.status !== 403) {
    if (carriesCsp(request.nextUrl.pathname)) {
      response.headers.set(CSP_HEADER, contentSecurityPolicy(process.env, request.nextUrl.pathname))
    }
  }
  return response
}

function blockedCrawlerResponse(request: NextRequest): NextResponse | null {
  if (request.nextUrl.pathname === '/robots.txt') return null
  if (!isBlockedCrawler(request.headers.get('user-agent'))) return null
  return new NextResponse(null, { status: 403, headers: { 'Cache-Control': 'private, no-store' } })
}

/** Solo las lecturas: el panel sigue escribiendo y borrando por la API de Payload. */
function mediaFileResponse(request: NextRequest): NextResponse | null {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  const target = mediaFileRedirect(request.nextUrl.pathname, process.env)
  return target ? NextResponse.redirect(target, 301) : null
}

function canonicalHostResponse(request: NextRequest): NextResponse | null {
  const { pathname, search } = request.nextUrl
  const target = canonicalHostRedirect(
    request.headers,
    `${pathname}${search}`,
    siteUrl(process.env, request.nextUrl.origin),
  )
  return target ? NextResponse.redirect(target, 301) : null
}

/**
 * Pregunta a /slug-conocido (en caché, caducada por las etiquetas de las páginas) si hay algo
 * en la dirección, y a dónde va si Torre la cambió. Si no hay respuesta, sigue a la página, que sabe qué hacer: un fallo aquí
 * nunca tumba una página.
 */
async function unknownSlugResponse(request: NextRequest): Promise<NextResponse | null> {
  const found = classifyPath(request.nextUrl.pathname, publicFileExists)
  if (found.kind === 'pass') return null
  if (found.kind === 'missing') return notFoundRewrite(request)
  const { slug } = found
  // Al propio servidor, no al host público (que pasaría por la CDN).
  const port = process.env.PORT || request.nextUrl.port || '3000'
  try {
    const res = await fetch(`http://127.0.0.1:${port}/slug-conocido?slug=${slug}`, {
      signal: AbortSignal.timeout(2000),
      headers: { 'x-slug-lookup': lookupToken(process.env) },
    })
    const { known, to } = (await res.json()) as { known?: boolean; to?: string }
    // Una dirección cambiada la responde el proxy, no la página: la ruta /[slug] es ISR y su
    // primera visita mandaba la cabecera Location dos veces (permanentRedirect al generar).
    if (to && request.nextUrl.pathname === `/${slug}`) {
      return NextResponse.redirect(
        new URL(`/${to}`, siteUrl(process.env, request.nextUrl.origin)),
        308,
      )
    }
    if (known !== false) return null
  } catch {
    return null
  }
  return notFoundRewrite(request)
}

const notFoundRewrite = (request: NextRequest) =>
  NextResponse.rewrite(new URL('/no-existe', request.nextUrl))

/** Si la dirección es un archivo de public/ (Next los sirve antes que las páginas). */
function publicFileExists(pathname: string): boolean {
  let path: string
  try {
    path = decodeURIComponent(pathname)
  } catch {
    return false
  }
  if (path.includes('..') || path.includes('\0')) return false
  return existsSync(join(process.cwd(), 'public', path))
}

function legacyResponse(request: NextRequest): NextResponse | null {
  const rule = lookupLegacyUrl(request.nextUrl.pathname)
  if (!rule) return null
  if (rule.status !== 410) {
    // Al origen público: detrás del proxy de Railway, el de la petición es el host interno.
    // Sin la query de la URL vieja: el destino es una página del sitio, con su ancla.
    const origin = siteUrl(process.env, request.nextUrl.origin)
    return NextResponse.redirect(new URL(rule.to, origin), rule.status)
  }
  const mode = resolveMode(request.cookies.get(MODE_COOKIE)?.value)
  // El tema del visitante si es uno gratis; si no, Amakna.
  const saved = request.cookies.get(THEME_COOKIE)?.value
  const theme = isFreeTheme(saved) ? saved : 'amakna'
  return new NextResponse(gonePage(mode, theme), {
    status: 410,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
