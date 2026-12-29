import type { Metadata } from 'next'

import { Areas } from '@/components/home/Areas'
import { Author } from '@/components/home/Author'
import { GuideTour } from '@/components/home/GuideTour'
import { Hero } from '@/components/home/Hero'
import { HomeIsland } from '@/components/home/HomeIsland'
import { Lineup } from '@/components/home/lineup/Lineup'
import { Perks } from '@/components/home/perks/Perks'
import { Tools } from '@/components/home/tools/Tools'
import { LiveStrip } from '@/components/home/LiveStrip'
import { JsonLd } from '@/components/site/JsonLd'
import { communityPlaces, plannerOpen } from '@/components/site/own-pages'
import { visibleNotice } from '@/lib/site-copy/notice'
import { websiteJsonLd } from '@/lib/seo/json-ld'
import { SITE_URL } from '@/lib/site/origin'
import '@/components/home/home.css'

import {
  loadHomeLineup,
  loadIndexTexts,
  loadLiveState,
  loadNavigation,
  loadSiteCounts,
  loadSiteSettings,
} from '../site-data'
import { type IndexParams, noStaticIndex, onlyIndex } from '../index-route'

// La URL canónica de la portada: «/». El título y la descripción son los del layout, de
// «Ajustes del sitio».
export const metadata: Metadata = { alternates: { canonical: '/' } }

// La portada se genera una vez y la CDN la guarda (src/app/(frontend)/[slug]/page.tsx). Lo
// único que la acorta es el directo de Torre, que se vuelve a mirar cada minuto
// (loadLiveState): regenerarla solo lee la caché de datos, no la base.
export const revalidate = 86400

export const generateStaticParams = noStaticIndex

/**
 * La portada (DESIGN.md, Layout: Home): el directo si lo hay (el worker de Twitch de Torre, en
 * caché un minuto: loadLiveState), el hero con la búsqueda, qué
 * vas a encontrar, cómo es una guía, las checklists y Torre. Las cifras y las checklists son
 * las mismas de la cabecera (loadSiteCounts, loadChecklistNav), así que nunca discrepan. Los
 * textos son de «Portada e índices», las redes de Torre de «Ajustes del sitio» y las secciones
 * de «Navegación»: se leen en el servidor y no suman JavaScript. El aviso de Torre (pestaña Aviso
 * de «Ajustes del sitio») sale si está activo y en sus fechas al generar la página.
 */
export default async function HomePage({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  const [counts, lineup, { home }, settings, nav, live] = await Promise.all([
    loadSiteCounts(),
    loadHomeLineup(),
    loadIndexTexts(),
    loadSiteSettings(),
    loadNavigation(),
    loadLiveState(),
  ])
  const { socials } = settings
  return (
    <main id="contenido" className="home">
      {/* El sitio y su búsqueda (/buscar?q=) para los buscadores (AGENTS.md, SEO). */}
      <JsonLd
        data={websiteJsonLd({
          siteUrl: SITE_URL,
          siteName: settings.name,
          description: settings.description,
        })}
      />
      <LiveStrip live={live} twitch={socials.twitch} />
      <Hero texts={home} notice={visibleNotice(settings.notice, new Date())} />
      <Lineup sheets={lineup} texts={home.checklists} />
      <Tools
        planner={plannerOpen(process.env)}
        places={communityPlaces(process.env).map(({ href }) => href)}
      />
      {plannerOpen(process.env) && <Perks />}
      <Areas
        counts={counts}
        texts={home.areas}
        sections={nav.sections}
        planner={plannerOpen(process.env)}
        places={communityPlaces(process.env)}
        socials={socials}
      />
      <GuideTour texts={home.tour} />
      <Author live={live} texts={home.author} socials={socials} />
      <HomeIsland />
    </main>
  )
}
