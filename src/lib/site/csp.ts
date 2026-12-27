import { adsEnabled, servesAds } from '../ads/ads'
import { umamiConfig } from '../analytics/umami'
import { sentryServerOptions } from '../monitoring/sentry'

type Env = Record<string, string | undefined>

/**
 * La política bloquea (SEC-2b): el navegador no carga lo que no abre y lo avisa a report-uri.
 * Antes fue Report-Only (SEC-2) hasta que los informes solo traían extensiones del navegador.
 * Las páginas con anuncios bloquean igual, pero no avisan (ver contentSecurityPolicy).
 */
export const CSP_HEADER = 'Content-Security-Policy'

const SELF = "'self'"

// El origen de una URL de configuración, o undefined si no es http(s). Nunca la ruta: la
// política abre un origen entero.
// Un origen que puede ir tal cual en una directiva. URL acepta «;» y «,» en el host, y un «;»
// cerraría la directiva: una variable mal escrita podría añadir otra (`;sandbox`).
const SAFE_ORIGIN = /^https?:\/\/[A-Za-z0-9.-]+(:\d+)?$/

function originOf(value: string | undefined): string | undefined {
  try {
    const url = new URL(value?.trim() ?? '')
    return SAFE_ORIGIN.test(url.origin) ? url.origin : undefined
  } catch {
    return undefined
  }
}

/**
 * El endpoint de Sentry para informes de CSP, sacado del DSN:
 * `https://<host>/api/<proyecto>/security/?sentry_key=<clave pública>` más el entorno y la
 * versión desplegada. Solo con las condiciones con las que arranca Sentry en el servidor
 * (sentryServerOptions): sin DSN o sin entorno desplegado (local, CI), nada. Un DSN que no se
 * entiende tampoco deja un informe a medias.
 *
 * Los informes los manda el navegador a Sentry, no el servidor: no pasan por el depurador de
 * src/lib/monitoring/scrub.ts. Llevan la URL de la página y la IP del visitante.
 */
function sentryReportUri(env: Env): string | undefined {
  const options = sentryServerOptions(env)
  if (!options) return undefined
  let dsn: URL
  try {
    dsn = new URL(options.dsn)
  } catch {
    return undefined
  }
  if (!SAFE_ORIGIN.test(dsn.origin)) return undefined
  const segments = dsn.pathname.split('/').filter(Boolean)
  const project = segments.pop()
  if (!dsn.username || !project || !/^\d+$/.test(project)) return undefined
  // La ruta delante del proyecto tampoco puede cerrar la directiva con un «;».
  if (!segments.every((segment) => /^[A-Za-z0-9._-]+$/.test(segment))) return undefined
  const prefix = segments.length ? `/${segments.join('/')}` : ''
  const query = new URLSearchParams({
    sentry_key: dsn.username,
    sentry_environment: options.environment,
  })
  if (options.release) query.set('sentry_release', options.release)
  return `${dsn.origin}${prefix}/api/${project}/security/?${query}`
}

/**
 * La Content-Security-Policy que lleva cada documento, construida con el entorno de
 * ejecución: UMAMI_HOST y SENTRY_DSN cambian con un reinicio, no con un build, así que la
 * pone el proxy en cada petición y no next.config (que evalúa headers() al compilar).
 *
 * Los scripts son `'self' 'unsafe-inline'`, sin hashes ni nonces, por decisión del usuario
 * (cuentas-premium, L8 y L17): Next emite scripts en línea distintos en cada página y cada
 * build (`self.__next_f.push(...)`, el arranque de Turbopack), así que ningún hash los cubre
 * y, con uno presente, el navegador ignora `'unsafe-inline'`; los nonces obligarían a
 * renderizar cada petición y romperían las páginas guardadas (S11).
 *
 * Fuera de este módulo no hay ninguna lista de orígenes. Cada uno sale de algo que la web
 * usa de verdad:
 * - media: el dominio de los archivos (MEDIA_BASE_URL); /api/media/file/<nombre> responde 301
 *   allí (src/lib/media/file-redirect.ts) y la redirección también cuenta como imagen.
 *   blob: son las vistas previas de las subidas del panel. api.dofusdu.de: los iconos del
 *   buscador de objetos del panel que aún no están en Media.
 * - connect-src: lo propio (la API, el índice de búsqueda, el panel), el dominio de los
 *   archivos (el panel los lee con fetch al editar un documento con imágenes; Sentry TA-WEB-P)
 *   y el Umami propio. El navegador no llama a nadie más: DofusDB y el worker de Twitch los
 *   llama el servidor.
 * - script-src de /entrar: el script de Turnstile (https://challenges.cloudflare.com), que solo
 *   cargan las pantallas de registro, reenvío y recuperación (`loadsTurnstile`).
 * - frame-src: la fachada de vídeo (src/components/game/VideoFacade.tsx) incrusta
 *   youtube-nocookie.com al hacer clic; Turnstile (cuentas, AUTH-3); y lo propio, porque
 *   la vista previa en vivo del panel enmarca /vista-previa.
 * - form-action: el inicio de sesión con Google y Discord (AUTH-4 y AUTH-5). El cobro
 *   (PAY-2) añadirá el suyo cuando se elija el proveedor.
 * - style-src con 'unsafe-inline': Next, Payload y los componentes escriben `style="…"`.
 * - El traductor de Chrome: sus imágenes (translate.google.com, www.gstatic.com) y sus
 *   estilos (www.gstatic.com) en la página de quien la traduce.
 * - Los anuncios (src/lib/ads/ads.ts), con ADS_ENABLED=1 y fuera del panel y de las pantallas
 *   de la cuenta (`servesAds`): `https:` en script-src, style-src, img-src, font-src,
 *   connect-src y frame-src (el banner de consentimiento y los anuncios traen sus estilos y
 *   fuentes). AdSense no admite una lista de
 *   orígenes, porque los dominios de sus anuncios cambian sin aviso
 *   (support.google.com/adsense/answer/16283098), y flower-ads carga Seedtag, que trae a sus
 *   propios compradores. Solo esquemas https: nada de http:, y el resto de directivas
 *   (object-src, base-uri, form-action, frame-ancestors) siguen igual. El panel, /entrar y
 *   /cuenta nunca los tienen: su política sigue cerrada a terceros.
 * - report-uri: falta en los documentos con anuncios. Lo que ahí se bloquea lo intentan los
 *   scripts de las redes (eval, vídeo desde blob:), en cada visita y sin nada que arreglar en
 *   la web, y esos avisos no dejan ver los errores de verdad. Solo cambia adónde se avisa: lo
 *   que se bloquea es lo mismo con report-uri y sin él.
 */
// Los iconos de objetos que el buscador del panel enseña antes de guardarlos en Media
// (src/lib/dofusdude/images.ts).
const DOFUSDUDE_IMAGES = 'https://api.dofusdu.de'

// Las fotos de perfil que Google y Discord devuelven al entrar con ellos (cuentas, UX-3).
const AVATAR_ORIGINS = ['https://lh3.googleusercontent.com', 'https://cdn.discordapp.com']
const TURNSTILE = 'https://challenges.cloudflare.com'

// Los anuncios abren todo origen https (ver contentSecurityPolicy).
const ADS = 'https:'

// El traductor de Chrome (también en iOS) pinta sus iconos y sus estilos dentro de la página
// que traduce, y avisa a translate.google.com con una imagen. Lo usan los visitantes que no
// leen español (Sentry TA-WEB-T, W y X). Solo imágenes y estilos: sus scripts no pasan por
// la política de la página.
const TRANSLATE_IMAGES = ['https://translate.google.com', 'https://www.gstatic.com']
const TRANSLATE_STYLES = 'https://www.gstatic.com'

/**
 * Las pantallas de /entrar cargan el script de Turnstile (cuentas, UX-3); ninguna otra
 * página lo hace, así que solo ellas lo tienen en `script-src`.
 */
export function loadsTurnstile(pathname: string): boolean {
  return pathname === '/entrar' || pathname.startsWith('/entrar/')
}

/** `pathname` es el de la petición: solo cambia los orígenes de `script-src` de /entrar. */
export function contentSecurityPolicy(env: Env, pathname = ''): string {
  const media = originOf(env.MEDIA_BASE_URL)
  const umami = umamiConfig(env)
  const umamiOrigin = umami ? originOf(umami.host) : undefined
  // next dev recarga con eval y un websocket; nada de esto llega a producción ni a los tests.
  const development = env.NODE_ENV === 'development'
  const withAds = adsEnabled(env) && servesAds(pathname)
  const ads = withAds ? [ADS] : []
  const reportUri = withAds ? undefined : sentryReportUri(env)

  const directives: [string, string[]][] = [
    ['default-src', [SELF]],
    [
      'script-src',
      [
        SELF,
        "'unsafe-inline'",
        ...(loadsTurnstile(pathname) ? [TURNSTILE] : []),
        ...(development ? ["'unsafe-eval'"] : []),
        ...ads,
      ],
    ],
    ['style-src', [SELF, "'unsafe-inline'", TRANSLATE_STYLES, ...ads]],
    [
      'img-src',
      [
        SELF,
        ...(media ? [media] : []),
        DOFUSDUDE_IMAGES,
        ...AVATAR_ORIGINS,
        ...TRANSLATE_IMAGES,
        'data:',
        'blob:',
        ...ads,
      ],
    ],
    ['font-src', [SELF, ...ads]],
    [
      'connect-src',
      [
        SELF,
        ...(media ? [media] : []),
        ...(umamiOrigin ? [umamiOrigin] : []),
        ...(development ? ['ws:', 'wss:'] : []),
        ...ads,
      ],
    ],
    ['frame-src', [SELF, 'https://www.youtube-nocookie.com', TURNSTILE, ...ads]],
    ['frame-ancestors', [SELF]],
    ['form-action', [SELF, 'https://accounts.google.com', 'https://discord.com']],
    ['base-uri', [SELF]],
    ['object-src', ["'none'"]],
    ...(reportUri ? [['report-uri', [reportUri]] as [string, string[]]] : []),
  ]
  return directives.map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ')
}

/**
 * Si la respuesta de esta ruta es un documento: páginas, panel y vista previa. No los chunks
 * de /_next (una cabecera de más en cada script suma al presupuesto de JS, igual que las
 * demás de security-headers.ts), ni la API, ni las imágenes generadas, ni los archivos
 * (un punto en el último tramo: robots.txt, sitemap.xml, public/img).
 */
export function carriesCsp(pathname: string): boolean {
  if (pathname === '/api' || pathname.startsWith('/api/')) return false
  if (pathname.startsWith('/_next/') || pathname === '/og') return false
  // La imagen para compartir de cada página (src/app/(frontend)/[slug]/og/route.ts).
  if (/^\/[^/]+\/og$/.test(pathname)) return false
  const last = pathname.split('/').pop() ?? ''
  return !last.includes('.')
}
