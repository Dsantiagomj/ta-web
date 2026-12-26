import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'

import { NextResponse, type NextRequest } from 'next/server'

import { NOINDEX_HEADER, isDevEnvironment } from '@/lib/dev-gate/dev-gate'
import { isBlockedCrawler } from '@/lib/dev-gate/robots'
import { NO_STORE } from '@/lib/http/reply'
import { mediaFileRedirect } from '@/lib/media/file-redirect'
import { cameThroughEdge, edgeSecretFrom } from '@/lib/members/client-ip'
import { gonePage } from '@/lib/redirects/gone-page'
import {
  classifyPath,
  lookupToken,
  NOT_FOUND_PATH,
  type SlugAnswer,
} from '@/lib/redirects/known-slugs'
import { snapshotAnswer } from '@/lib/redirects/slug-snapshot'
import { lookupLegacyUrl } from '@/lib/redirects/table'
import { canonicalHostRedirect, requestHost } from '@/lib/site/canonical-host'
import { CSP_HEADER, carriesCsp, contentSecurityPolicy } from '@/lib/site/csp'
import { formFieldsRedirect } from '@/lib/site/form-fields'
import { siteUrl } from '@/lib/site/origin'
import {
  PANEL_COOKIE,
  panelOrigin,
  panelRobotsTxt,
  routeByHost,
  stripPanelCookie,
  type HostRouting,
} from '@/lib/site/panel-host'
import { publicQuery } from '@/lib/site/public-query'
import { RAW_QUERY_HEADER } from '@/lib/site/raw-query'
import { MODE_COOKIE, THEME_COOKIE, isFreeTheme, resolveMode } from '@/lib/theme/theme'

// Proxy de Next (antes middleware), en el runtime de Node: lee el entorno en cada
// petición, no al compilar. Sin matcher, para cubrir también los estáticos, la API y el
// panel. Once cosas:
// - Con PANEL_URL, el panel vive en su propio host (src/lib/site/panel-host.ts): en el del
//   sitio, /admin y /vista-previa van al panel (308), la API REST de Payload (sus rutas de
//   acceso, /api/users/…, incluidas) responde 404 salvo lo que usan las páginas, y la cookie
//   payload-token no llega a la app, y se caduca; en
//   el del panel, solo se sirve el panel, su API y los estáticos, todo con noindex, y solo a
//   lo que pasó por Cloudflare (x-ta-edge): el origen de Railway no se salta Access. Es lo
//   primero: ni los anuncios del sitio pueden usar una sesión del panel.
// - Una petición de página que trae campos de los formularios de la cuenta, que solo leen las
//   rutas de la API, vuelve a la página sin ellos (src/lib/site/form-fields.ts). Antes que las
//   demás redirecciones, que conservan la consulta.
// - Los rastreadores de BLOCKED_CRAWLERS (src/lib/dev-gate/robots.ts) reciben 403 en todo
//   salvo robots.txt: robots.txt solo frena a los que lo respetan.
// - Con MEDIA_BASE_URL, /api/media/file/<nombre> responde 301 al archivo en el dominio de R2
//   (src/lib/media/file-redirect.ts): ni Payload ni la base ven la petición.
// - El dominio sin www (torrentearcano.com) responde 301 a la misma ruta en www, el host
//   canónico de NEXT_PUBLIC_SITE_URL.
// - Una ruta pública de /api que guarda la CDN, pedida con parámetros que no lee, responde 307 a
//   la misma sin ellos (src/lib/site/public-query.ts): la CDN guarda una copia por dirección.
// - Las URL antiguas de Squarespace (src/lib/redirects/table.ts): redirección directa a la
//   página nueva (301, o 307 en una sección que aún cambia) o 410. La tabla es un Map en
//   memoria: una búsqueda por petición, sin base.
// - Una dirección cambiada (colección redirects) responde 308 a la nueva, con una sola cabecera
//   Location (ver unknownSlugResponse).
// - Una dirección que no es de ninguna página ni de ninguna ruta va a la 404 del sitio
//   (NOT_FOUND_PATH, src/app/global-not-found.tsx), que no se guarda: /[slug] es ISR y Next
//   guardaría una entrada en disco por cada dirección inventada (classifyPath, en
//   src/lib/redirects/known-slugs.ts).
// - En el entorno dev, que es público pero no se indexa: noindex en cada respuesta.
// - La Content-Security-Policy que bloquea (src/lib/site/csp.ts) en los documentos: aquí y
//   no en next.config porque lleva UMAMI_HOST y SENTRY_DSN, que se leen al ejecutar, no al
//   compilar. El proxy corre antes de la caché de las páginas guardadas (ISR): poner una
//   cabecera no las vuelve dinámicas (tests/e2e/csp.spec.ts).
export async function proxy(request: NextRequest) {
  const routing = hostRouting(request)
  const response =
    blockedCrawlerResponse(request) ??
    hostResponse(routing) ??
    formFieldsResponse(request, routing) ??
    mediaFileResponse(request) ??
    canonicalHostResponse(request) ??
    publicQueryResponse(request, routing) ??
    legacyResponse(request) ??
    (await unknownSlugResponse(request, routing)) ??
    NextResponse.next(forwarded(request, routing))
  if (isDevEnvironment(process.env) || routing.surface === 'panel') {
    response.headers.set('X-Robots-Tag', NOINDEX_HEADER)
  }
  // Una sesión del panel que llega al host del sitio es una cookie vieja: se caduca.
  if (routing.surface === 'site' && request.cookies.has(PANEL_COOKIE)) {
    response.cookies.set(PANEL_COOKIE, '', { path: '/', maxAge: 0 })
  }
  // Solo los documentos: ni redirecciones ni el 403 de un rastreador, ni /_next/static, la API
  // y los archivos (carriesCsp).
  if (!response.headers.has('location') && response.status !== 403) {
    if (carriesCsp(request.nextUrl.pathname)) {
      response.headers.set(CSP_HEADER, contentSecurityPolicy(process.env, request.nextUrl.pathname))
    }
  }
  return response
}

/** Con PANEL_URL, qué host es y qué hace falta con la petición (src/lib/site/panel-host.ts). */
function hostRouting(request: NextRequest): HostRouting {
  if (!process.env.PANEL_URL?.trim()) return { surface: 'off' }
  const site = siteUrl(process.env, request.nextUrl.origin)
  return routeByHost({
    panelOrigin: panelOrigin(process.env, site),
    siteOrigin: site,
    host: requestHost(request.headers),
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    isStaticFile: isPublicFile,
    viaEdge: cameThroughEdge(request.headers, edgeSecretFrom(process.env)),
  })
}

function hostResponse(routing: HostRouting): NextResponse | null {
  const { response } = routing
  if (!response) return null
  if (response.kind === 'redirect') return NextResponse.redirect(response.to, 308)
  if (response.kind === 'robots') {
    return new NextResponse(panelRobotsTxt(), {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }
  return new NextResponse(null, { status: 404, headers: { 'Cache-Control': NO_STORE } })
}

/**
 * Las cabeceras con las que la petición sigue hasta la app: en el host del sitio, sin la
 * cookie de sesión del panel. Sin nada que cambiar, undefined: la petición sigue tal cual.
 */
function forwarded(
  request: NextRequest,
  routing: HostRouting,
): { request: { headers: Headers } } | undefined {
  if (routing.surface !== 'site') return undefined
  const cookie = stripPanelCookie(request.headers.get('cookie'))
  if (cookie === null) return undefined
  const headers = new Headers(request.headers)
  if (cookie) headers.set('cookie', cookie)
  else headers.delete('cookie')
  return { request: { headers } }
}

function blockedCrawlerResponse(request: NextRequest): NextResponse | null {
  if (request.nextUrl.pathname === '/robots.txt') return null
  if (!isBlockedCrawler(request.headers.get('user-agent'))) return null
  return new NextResponse(null, { status: 403, headers: { 'Cache-Control': NO_STORE } })
}

/** Solo las páginas del sitio: ni el panel ni la API, que leen sus propios campos. */
function formFieldsResponse(request: NextRequest, routing: HostRouting): NextResponse | null {
  const { pathname, search, origin } = request.nextUrl
  if (routing.surface === 'panel' || pathname.startsWith('/admin') || !carriesCsp(pathname)) {
    return null
  }
  const target = formFieldsRedirect(
    { method: request.method, pathname, search, action: request.headers.has('next-action') },
    siteUrl(process.env, origin),
  )
  if (!target) return null
  return NextResponse.redirect(target.to, {
    status: target.status,
    headers: { 'Cache-Control': NO_STORE },
  })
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

/** Solo en el sitio: el panel no pasa por la CDN. */
function publicQueryResponse(request: NextRequest, routing: HostRouting): NextResponse | null {
  if (routing.surface === 'panel') return null
  if (request.method !== 'GET' && request.method !== 'HEAD') return null
  // Como llegó: nextUrl.search ya viene escrita de nuevo por Next (src/lib/site/raw-query.ts).
  const search = request.headers.get(RAW_QUERY_HEADER) ?? request.nextUrl.search
  const query = publicQuery(request.nextUrl.pathname, search)
  if (query === null) return null
  const target = new URL(siteUrl(process.env, request.nextUrl.origin))
  target.pathname = request.nextUrl.pathname
  target.search = query
  // 307 y sin guardar: un parámetro que una versión nueva sí lea no puede seguir redirigido.
  return NextResponse.redirect(target, { status: 307, headers: { 'Cache-Control': NO_STORE } })
}

/**
 * Busca en la lista de direcciones si hay algo en esta, y a dónde va si Torre la cambió: en la
 * copia en memoria (src/lib/redirects/slug-snapshot.ts) y, si no hay una al día, preguntando a
 * /slug-conocido. Si no hay respuesta, sigue a la página, que sabe qué hacer: un fallo aquí nunca
 * tumba una página.
 */
async function unknownSlugResponse(
  request: NextRequest,
  routing: HostRouting,
): Promise<NextResponse | null> {
  const found = classifyPath(request.nextUrl.pathname, publicFileExists)
  if (found.kind === 'pass') return null
  if (found.kind === 'missing') return notFoundRewrite(request, routing)
  const { slug } = found
  const answer = snapshotAnswer(slug) ?? (await askSlugRoute(request, slug))
  if (!answer) return null
  // Una dirección cambiada la responde el proxy, no la página: la ruta /[slug] es ISR y su
  // primera visita mandaba la cabecera Location dos veces (permanentRedirect al generar).
  if (answer.to && request.nextUrl.pathname === `/${slug}`) {
    return NextResponse.redirect(
      new URL(`/${answer.to}`, siteUrl(process.env, request.nextUrl.origin)),
      308,
    )
  }
  return answer.known === false ? notFoundRewrite(request, routing) : null
}

/** La respuesta de /slug-conocido, que de paso deja la copia en memoria; null si falla. */
async function askSlugRoute(
  request: NextRequest,
  slug: string,
): Promise<Partial<SlugAnswer> | null> {
  // Al propio servidor, no al host público (que pasaría por la CDN).
  const port = process.env.PORT || request.nextUrl.port || '3000'
  try {
    const res = await fetch(`http://127.0.0.1:${port}/slug-conocido?slug=${slug}`, {
      signal: AbortSignal.timeout(2000),
      headers: { 'x-slug-lookup': lookupToken(process.env) },
    })
    return (await res.json()) as Partial<SlugAnswer>
  } catch {
    return null
  }
}

const notFoundRewrite = (request: NextRequest, routing: HostRouting) =>
  NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.nextUrl), forwarded(request, routing))

/** Si la dirección es un archivo de public/ (Next los sirve antes que las páginas). */
function publicFileExists(pathname: string): boolean {
  const file = publicFilePath(pathname)
  return file !== null && existsSync(file)
}

/** Lo mismo, pero solo un archivo: ni la raíz ni una carpeta de public/. */
function isPublicFile(pathname: string): boolean {
  const file = publicFilePath(pathname)
  try {
    return file !== null && statSync(file).isFile()
  } catch {
    return false
  }
}

function publicFilePath(pathname: string): string | null {
  let path: string
  try {
    path = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (path.includes('..') || path.includes('\0')) return null
  return join(process.cwd(), 'public', path)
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
  // El tema del visitante si es uno gratis; si no, Amakna: el 410 no sabe si es Premium.
  const saved = request.cookies.get(THEME_COOKIE)?.value
  const theme = isFreeTheme(saved) ? saved : 'amakna'
  return new NextResponse(gonePage(mode, theme), {
    status: 410,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
