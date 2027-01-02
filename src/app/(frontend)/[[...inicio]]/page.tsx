import type { Metadata } from 'next'

import { Author } from '@/components/home/author/Author'
import { DealRest } from '@/components/home/deal/Deal'
import { GuideTour } from '@/components/home/tour/GuideTour'
import { SignUp } from '@/components/home/signup/SignUp'
import { Hero } from '@/components/home/Hero'
import { HomeIsland } from '@/components/home/HomeIsland'
import { LINEUP } from '@/components/home/lineup/cast'
import { Lineup } from '@/components/home/lineup/Lineup'
import { Perks } from '@/components/home/perks/Perks'
import { openTools, Tools } from '@/components/home/tools/Tools'
import { World } from '@/components/home/world/World'
import { LiveStrip } from '@/components/home/LiveStrip'
import { HomeNews } from '@/components/news/HomeNews'
import { JsonLd } from '@/components/site/JsonLd'
import { communityPlaces, plannerOpen } from '@/components/site/own-pages'
import { visibleNotice } from '@/lib/site-copy/notice'
import { websiteJsonLd } from '@/lib/seo/json-ld'
import { SITE_URL } from '@/lib/site/origin'
import '@/components/home/home.css'

import {
  loadHomeLineup,
  loadHomeWorld,
  loadIndexTexts,
  loadLiveState,
  loadNavigation,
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
 * caché un minuto: loadLiveState), el hero con la búsqueda y las cartas, las checklists, lo último en la web, las herramientas,
 * Premium, todas las guías sobre el mapamundi, cómo es una guía y Torre. Los
 * textos son de «Portada e índices», las redes de Torre de «Ajustes del sitio» y las secciones
 * de «Navegación»: se leen en el servidor y no suman JavaScript. El aviso de Torre (pestaña Aviso
 * de «Ajustes del sitio») sale si está activo y en sus fechas al generar la página.
 */
export default async function HomePage({ params }: { params: IndexParams }) {
  await onlyIndex(params)
  const [lineup, { zones, wellRead }, { home }, settings, nav, live] = await Promise.all([
    loadHomeLineup(),
    loadHomeWorld(),
    loadIndexTexts(),
    loadSiteSettings(),
    loadNavigation(),
    loadLiveState(),
  ])
  const { socials } = settings
  const open = {
    planner: plannerOpen(process.env),
    places: communityPlaces(process.env).map(({ href }) => href),
  }
  const cards = [
    ...(LINEUP.some(({ slug }) => lineup[slug]) ? (['lineup'] as const) : []),
    ...openTools(open).map(({ key }) => key),
    ...(zones.length ? (['world'] as const) : []),
  ]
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
      <Hero
        texts={home}
        notice={visibleNotice(settings.notice, new Date())}
        wellRead={wellRead}
        cards={cards}
      />
      <DealRest back={cards.length > 0}>
        <Lineup sheets={lineup} texts={home.checklists} />
        <HomeNews />
        <Tools {...open} />
        {open.planner && <Perks />}
        <World zones={zones} sections={nav.sections} dofusText={home.areas.dofusText} />
        <GuideTour texts={home.tour} />
        {open.planner && <SignUp />}
        <Author live={live} texts={home.author} socials={socials} />
      </DealRest>
      <HomeIsland />
    </main>
  )
}
