import type { MetadataRoute } from 'next'

import { siteUrl } from '@/lib/site/origin'

import { isDevEnvironment } from './dev-gate'

type Env = Record<string, string | undefined>

/**
 * Rastreadores que no traen visitas y gastan servidor (herramientas de SEO de terceros y
 * recolectores para entrenar modelos): fuera de toda la web. Los buscadores no van aquí.
 */
export const BLOCKED_CRAWLERS = [
  'AhrefsBot',
  'Amazonbot',
  'GPTBot',
  'SemrushBot',
  'Bytespider',
  'DotBot',
  'PetalBot',
]

const BLOCKED_PATTERN = new RegExp(BLOCKED_CRAWLERS.join('|'), 'i')

/**
 * Si el agente de usuario es de un rastreador bloqueado. robots.txt solo frena a los que lo
 * leen; src/proxy.ts les responde 403 a los demás. Una petición sin agente pasa: la CDN de
 * Railway revalida las páginas así.
 */
export function isBlockedCrawler(userAgent: string | null): boolean {
  return Boolean(userAgent) && BLOCKED_PATTERN.test(userAgent as string)
}

// robots.txt según el entorno: dev no se rastrea nunca; producción se rastrea, salvo el panel de
// Payload y los rastreadores bloqueados, y anuncia /sitemap.xml con el origen público del sitio.
// Las pantallas de miembros (/entrar, /cuenta, /guardadas, /grupo, /planificador) no van aquí:
// llevan noindex, y un buscador que no puede entrar nunca lo lee y puede indexar la dirección sola.
export function robotsFor(env: Env): MetadataRoute.Robots {
  if (isDevEnvironment(env)) return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: '/admin' },
      { userAgent: BLOCKED_CRAWLERS, disallow: '/' },
    ],
    sitemap: `${siteUrl(env)}/sitemap.xml`,
  }
}
