import { NextResponse, type NextRequest } from 'next/server'

import { NOINDEX_HEADER, isDevEnvironment } from '@/lib/dev-gate/dev-gate'
import { gonePage } from '@/lib/redirects/gone-page'
import { lookupLegacyUrl } from '@/lib/redirects/table'
import { canonicalHostRedirect } from '@/lib/site/canonical-host'
import { siteUrl } from '@/lib/site/origin'
import { MODE_COOKIE, THEME_COOKIE, isFreeTheme, resolveMode } from '@/lib/theme/theme'

// Proxy de Next (antes middleware), en el runtime de Node: lee el entorno en cada
// petición, no al compilar. Sin matcher, para cubrir también los estáticos, la API y el
// panel. Tres cosas:
// - El dominio sin www (torrentearcano.com) responde 301 a la misma ruta en www, el host
//   canónico de NEXT_PUBLIC_SITE_URL.
// - Las URL antiguas de Squarespace (src/lib/redirects/table.ts): redirección directa a la
//   página nueva (301, o 307 en una sección que aún cambia) o 410. La tabla es un Map en
//   memoria: una búsqueda por petición, sin base.
// - En el entorno dev, que es público pero no se indexa: noindex en cada respuesta.
export function proxy(request: NextRequest) {
  const response = canonicalHostResponse(request) ?? legacyResponse(request) ?? NextResponse.next()
  if (isDevEnvironment(process.env)) response.headers.set('X-Robots-Tag', NOINDEX_HEADER)
  return response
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
  // El tema del visitante si es uno gratis; el Ocre, premium, pide el derecho: Amakna.
  const saved = request.cookies.get(THEME_COOKIE)?.value
  const theme = isFreeTheme(saved) ? saved : 'amakna'
  return new NextResponse(gonePage(mode, theme), {
    status: 410,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  })
}
