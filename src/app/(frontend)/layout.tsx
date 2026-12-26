import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import { Ambience } from '@/components/site/Ambience'
import { KofiFloat } from '@/components/site/Kofi'
import { SiteFooter } from '@/components/site/SiteFooter'
import { classLinks, dungeonLinks, legalLinks, TOP_ANCHOR } from '@/components/site/nav'
import { communityPlaces, ownPages, plannerOpen } from '@/components/site/own-pages'
import { SiteHeader } from '@/components/site/SiteHeader'
import { membersMode } from '@/lib/members/flags'
import { adsEnabled, adsScript } from '@/lib/ads/ads'
import { loadAdsSettings } from '@/lib/ads/load'
import { liveNetworks } from '@/lib/ads/networks'
import { umamiConfig, umamiScript } from '@/lib/analytics/umami'
import { modeScript } from '@/lib/theme/mode-script'
import { themeViewport } from '@/lib/theme/theme-color'
import { DEFAULT_MODE, DEFAULT_THEME } from '@/lib/theme/theme'
import { freshScript } from '@/lib/site/fresh-script'
import { SITE_URL } from '@/lib/site/origin'
import { siteMetadata } from '@/lib/site-copy/metadata'
import { fontVariables } from '@/styles/fonts'
import '@/styles/globals.css'

import {
  loadChecklistNav,
  loadDofusNav,
  loadNavigation,
  loadPageNav,
  loadSectionNav,
  loadSiteSettings,
} from './site-data'

// El nombre, la descripción y la imagen al compartir son de «Ajustes del sitio».
export async function generateMetadata(): Promise<Metadata> {
  return { metadataBase: new URL(SITE_URL), ...siteMetadata(await loadSiteSettings()) }
}

// La barra del navegador del móvil toma el color de la barra de la cabecera del tema por
// defecto. El layout no lee las cookies (así las páginas se guardan en la CDN): el script del
// <head> la pone al día con el tema y el modo del visitante (src/lib/theme/mode-script.ts).
export function generateViewport(): Viewport {
  return themeViewport(DEFAULT_THEME, DEFAULT_MODE)
}

export default async function FrontendLayout({ children }: { children: ReactNode }) {
  const [dofus, checklists, pages, settings, nav, sectionNav] = await Promise.all([
    loadDofusNav(),
    loadChecklistNav(),
    loadPageNav(),
    loadSiteSettings(),
    loadNavigation(),
    loadSectionNav(),
  ])
  // Las listas de clases y mazmorras: de momento el menú solo enseña cuántas hay.
  const classes = classLinks(sectionNav.classes)
  const places = communityPlaces(process.env)
  const planner = plannerOpen(process.env)
  // La analítica sin cookies (Umami), leída del entorno al generar la página: sin UMAMI_HOST y
  // UMAMI_WEBSITE_ID, o en el entorno dev, no se pinta nada.
  const analytics = umamiConfig(process.env)
  // Pone al día una pestaña que se quedó en una versión anterior (src/lib/site/fresh-script.ts).
  const fresh = freshScript(process.env)
  const dungeons = dungeonLinks(sectionNav.dungeons)
  // Los anuncios: ADS_ENABLED (del entorno) los permite y «Publicidad» (el panel) dice qué
  // redes cargan. El script decide en el navegador, tras preguntar a /api/me, si el visitante es
  // premium y no los ve (src/lib/ads/ads.ts).
  const accounts = membersMode(process.env)
  const adNetworks = adsEnabled(process.env) ? liveNetworks(await loadAdsSettings()) : []

  // data-scroll-behavior: el desplazamiento suave (globals.css) es para las anclas de la
  // página; Next lo apaga al cambiar de ruta, que salta arriba sin animación.
  return (
    <html
      lang="es"
      data-theme={DEFAULT_THEME}
      data-mode={DEFAULT_MODE}
      data-scroll-behavior="smooth"
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>
        <script data-mode-script="" dangerouslySetInnerHTML={{ __html: modeScript }} />
        {fresh && <script dangerouslySetInnerHTML={{ __html: fresh }} />}
        {analytics && <script dangerouslySetInnerHTML={{ __html: umamiScript(analytics) }} />}
        {adNetworks.length > 0 && (
          <script
            dangerouslySetInnerHTML={{
              __html: adsScript({ members: accounts !== 'off', networks: adNetworks }),
            }}
          />
        )}
      </head>
      <body id={TOP_ANCHOR}>
        <SiteHeader
          counts={{ classes: classes.length, dungeons: dungeons.length }}
          dofus={dofus}
          checklists={checklists}
          places={places}
          planner={planner}
          pages={[...ownPages(process.env), ...pages]}
          initialMode={DEFAULT_MODE}
          initialTheme={DEFAULT_THEME}
          socials={settings.socials}
          sections={nav.sections}
          featured={nav.featured}
          accounts={accounts}
        />
        {children}
        {/* El Ko-fi flotante va justo antes del pie: pegado abajo, se queda encima de él al
            llegar y se va mientras entra (DESIGN.md, Layout: Ko-fi). */}
        <KofiFloat url={settings.socials.kofi.url} label={settings.footer.kofiTitle} />
        <SiteFooter
          year={new Date().getFullYear()}
          legal={legalLinks(pages)}
          settings={settings}
          sections={nav.sections}
          places={places}
          planner={planner}
        />
        <Ambience />
      </body>
    </html>
  )
}
