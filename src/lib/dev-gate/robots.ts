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

// robots.txt según el entorno: dev no se rastrea nunca; producción se indexa, salvo el
// panel de Payload y los rastreadores bloqueados, y anuncia /sitemap.xml con el origen
// público del sitio.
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
