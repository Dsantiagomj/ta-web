import { POSTER_PROGRESS_URL } from '../checklists/poster-progress-url'
import { previewOrigin } from '../guides/preview'
import { GUIDE_SEARCH_INDEX_URL } from '../search/guide-index'
import { siteUrl } from './origin'

type Env = Record<string, string | undefined>

// El panel de Payload en su propio host (PANEL_URL, https://panel.torrentearcano.com en
// producción). Los anuncios corren en el host público con permiso para ejecutar scripts de
// terceros (src/lib/site/csp.ts): si la sesión del panel viviera ahí, uno de esos scripts
// podría llamar a la API de Payload con ella. La cookie `payload-token` es de un host, así
// que en el del panel el navegador no la manda al sitio. Sin PANEL_URL (desarrollo, pruebas,
// local) nada de esto actúa y el panel sigue en el mismo origen que el sitio.

/** La cookie de sesión de Payload (`<cookiePrefix>-token`, con el prefijo por defecto). */
export const PANEL_COOKIE = 'payload-token'

/**
 * El origen del panel, o null si no hay panel aparte: PANEL_URL vacía o con el mismo origen
 * que el del sitio. Un valor que no es una URL http(s) lanza: callarlo dejaría la sesión del
 * panel expuesta sin que nadie lo note.
 */
export function panelOrigin(env: Env, siteOrigin?: string): string | null {
  const raw = env.PANEL_URL?.trim()
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new Error(`PANEL_URL no es una URL: «${raw}»`)
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`PANEL_URL tiene que ser http(s): «${raw}»`)
  }
  const site = new URL(siteOrigin ?? siteUrl(env)).origin
  return url.origin === site ? null : url.origin
}

/**
 * Lo que Payload necesita saber del panel: serverURL (los enlaces de los correos y de la API
 * en el panel), csrf (la cookie de sesión solo vale si la petición viene del panel) y las
 * cookies de sesión: Secure si el panel va en https, Lax porque Cloudflare Access devuelve al
 * panel con una navegación entre sitios (Strict no la mandaría), sin `domain` para que sea de
 * un solo host. Sin panel aparte queda como siempre: sin serverURL ni csrf.
 */
export function panelAuth(env: Env): {
  serverURL: string | undefined
  csrf: string[]
  cookies: { secure: boolean; sameSite: 'Lax' }
} {
  const panel = panelOrigin(env)
  if (panel) {
    return {
      serverURL: panel,
      csrf: [panel],
      cookies: { secure: panel.startsWith('https://'), sameSite: 'Lax' },
    }
  }
  const site = env.NEXT_PUBLIC_SITE_URL?.trim() ?? ''
  return {
    serverURL: undefined,
    csrf: [],
    cookies: { secure: site.startsWith('https://'), sameSite: 'Lax' },
  }
}

/**
 * El origen del iframe de la vista previa en vivo: el del panel si lo hay, porque
 * /vista-previa pide la sesión del panel; si no, el del sitio (src/lib/guides/preview.ts).
 */
export function panelPreviewOrigin(env: Env, requestOrigin: string): string {
  return panelOrigin(env) ?? previewOrigin(env, requestOrigin)
}

/** Quita la cookie de sesión de una cabecera Cookie. Null si no la llevaba. */
export function stripPanelCookie(cookie: string | null): string | null {
  if (!cookie) return null
  const parts = cookie.split(';')
  const kept = parts.filter((part) => part.split('=')[0].trim() !== PANEL_COOKIE)
  return kept.length === parts.length ? null : kept.map((part) => part.trim()).join('; ')
}

/** robots.txt del host del panel: no se rastrea nada. */
export function panelRobotsTxt(): string {
  return 'User-agent: *\nDisallow: /\n'
}

export type HostResponse =
  { kind: 'redirect'; to: string } | { kind: 'notFound' } | { kind: 'robots' }

export type HostRouting = { surface: 'off' | 'site' | 'panel'; response?: HostResponse }

/** La ruta sin trampas para comparar: un solo %-escape resuelto, sin barras repetidas y en minúsculas. */
function comparable(pathname: string): string {
  let path = pathname
  try {
    path = decodeURIComponent(pathname)
  } catch {
    // Una ruta que no se decodifica no coincide con ninguna ruta propia.
  }
  return path.replace(/\/{2,}/g, '/').toLowerCase()
}

const underPath = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`)

const PANEL_ICON = /^\/(?:favicon|icon\d*|apple-icon)(?:-[a-z0-9]+)?\.(?:png|svg|ico)$/

/** El destino en otro origen: se pega al origen, nunca se resuelve contra él. */
const at = (origin: string, pathname: string, search: string) =>
  `${origin}/${pathname.replace(/^[/\\]+/, '')}${search}`

/**
 * Las rutas de la web en src/app/(frontend)/api (una carpeta cada una). Una carpeta nueva entra
 * aquí: tests/unit/panel-host.test.ts falla si falta alguna.
 */
const SITE_API_ROUTES = [
  'auth',
  'comentarios',
  'correo',
  'cuenta',
  'directo',
  'equipo',
  'grupos',
  'guardadas',
  'me',
  'notas',
  'pasos',
  'personajes',
  'planificador',
  'progress',
].map((segment) => `/api/${segment}`)

/** Los endpoints de Payload que llaman las páginas y los monitores, tal cual. */
const SITE_PAYLOAD_ENDPOINTS = [
  '/api/health',
  '/api/ready',
  GUIDE_SEARCH_INDEX_URL,
  POSTER_PROGRESS_URL,
]

/** Los detalles de una checklist (src/lib/checklists/details-url.ts). */
const CHECKLIST_DETAILS = /^\/api\/checklists\/[^/]+\/details$/

/** Los archivos de la biblioteca: con MEDIA_BASE_URL, el proxy responde 301 al dominio de R2. */
const MEDIA_FILE_PREFIX = '/api/media/file/'

/**
 * Si el host del sitio sirve esta ruta de /api (ya comparable). La API REST de Payload
 * (colecciones, globals, versiones y los endpoints del panel) no: solo la usa el panel, en su
 * host, y en el del sitio cualquiera podría leer con ella todo el contenido de una vez.
 */
function siteServesApi(path: string): boolean {
  return (
    SITE_API_ROUTES.some((prefix) => underPath(path, prefix)) ||
    SITE_PAYLOAD_ENDPOINTS.includes(path) ||
    CHECKLIST_DETAILS.test(path) ||
    path.startsWith(MEDIA_FILE_PREFIX)
  )
}

/**
 * A qué host llegó la petición y qué hace falta con ella (con PANEL_URL puesta):
 * - host del panel, solo si pasó por Cloudflare (si no, 404): sirve /admin, /api, /vista-previa, /_next y los archivos estáticos;
 *   robots.txt lo responde él; lo demás va al mismo camino del sitio (308);
 * - cualquier otro host (el del sitio, el de Railway, localhost): es el sitio. /admin y
 *   /vista-previa van al panel (308) y la API REST de Payload no existe (404), con sus rutas de
 *   acceso (/api/users/…) y GraphQL: nadie saca una sesión del panel en el host público, ni lee
 *   las colecciones enteras. Solo quedan las rutas de /api que usan las páginas (siteServesApi).
 */
export function routeByHost(input: {
  panelOrigin: string | null
  siteOrigin: string
  host: string
  pathname: string
  search: string
  isStaticFile: (pathname: string) => boolean
  /** Si pasó por Cloudflare (cameThroughEdge); el host del panel no responde a nada más. */
  viaEdge: boolean
}): HostRouting {
  const { panelOrigin: panel, siteOrigin, host, pathname, search, isStaticFile, viaEdge } = input
  if (!panel) return { surface: 'off' }
  const path = comparable(pathname)

  if (host === new URL(panel).host.toLowerCase()) {
    // Railway enruta por Host: «Host: panel…» en su origen se salta Cloudflare Access.
    if (!viaEdge) return { surface: 'panel', response: { kind: 'notFound' } }
    if (path === '/robots.txt') return { surface: 'panel', response: { kind: 'robots' } }
    const served =
      underPath(path, '/admin') ||
      underPath(path, '/api') ||
      underPath(path, '/vista-previa') ||
      path.startsWith('/_next/') ||
      PANEL_ICON.test(path) ||
      isStaticFile(pathname)
    if (served) return { surface: 'panel' }
    return {
      surface: 'panel',
      response: { kind: 'redirect', to: at(siteOrigin, pathname, search) },
    }
  }

  if (underPath(path, '/admin') || underPath(path, '/vista-previa')) {
    return { surface: 'site', response: { kind: 'redirect', to: at(panel, pathname, search) } }
  }
  // La API de Payload, con sus rutas de acceso (/api/users/…) y GraphQL, que tiene su propio login.
  if (underPath(path, '/api') && !siteServesApi(path)) {
    return { surface: 'site', response: { kind: 'notFound' } }
  }
  return { surface: 'site' }
}
