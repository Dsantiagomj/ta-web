import { useId } from 'react'

import { Lockup } from '@/components/brand/Lockup'

import { SocialIcon, UpIcon } from './icons'
import { ALMANAX_PATH } from '@/lib/almanax/path'
import { NEWS_PATH } from '@/lib/news/path'
import { PLANNER_HREF } from '@/lib/planner/client/strings'
import { resolveSiteSettings, type SiteSettings } from '@/lib/site-copy/resolve'

import {
  LEGAL_LINKS,
  type NavLink,
  openSections,
  type Section,
  SECTIONS,
  social,
  TOP_ANCHOR,
} from './nav'
import { footerLiveScript, liveCardHtml } from './footer-live'
import { NEW_TAB, NewTabNote, SiteOrWebLink } from './NewTab'
import { StaticImg } from './StaticImg'
import { gameDataCredit, siteShellStrings } from './strings'
import './site.css'

const DEFAULT_SETTINGS = resolveSiteSettings(null)

const s = siteShellStrings.footer
const newTab = siteShellStrings.newTab
const CHANNELS = ['twitch', 'kick', 'youtube'] as const

/**
 * Los enlaces de Explorar: las secciones con página, en el orden de «Navegación», con el
 * Planificador tras Dofus y Checklists (son sus herramientas), y al final las páginas que no
 * son una sección del panel: el Almanax, Premium y Novedades.
 */
function exploreLinks(sections: Section[], planner: boolean): NavLink[] {
  const open = openSections(sections)
  const links: NavLink[] = open.map(({ title, href }) => ({ name: title, href }))
  if (planner) {
    const after = Math.max(
      ...['dofus', 'checklists'].map((key) => open.findIndex((sec) => sec.key === key)),
    )
    const at = after < 0 ? links.length : after + 1
    links.splice(at, 0, { name: s.planner, href: PLANNER_HREF })
  }
  return [
    ...links,
    { name: s.almanax, href: ALMANAX_PATH },
    { name: s.premium, href: '/premium' },
    { name: s.news, href: NEWS_PATH },
  ]
}

/**
 * El pie de todo el sitio (DESIGN.md, Layout: Footer). Arriba, tres columnas: Torre con
 * los directos; Explorar, con las secciones, el Planificador, Premium y Novedades; y
 * Comunidad, con el Tablero, el Intercambio de almas, el Discord, Ko-fi y los canales de Torre
 * en casillas de inventario. Abajo, la banda legal. Cada enlace sale
 * una sola vez: Discord y Ko-fi van en sus tarjetas y las casillas son los tres canales.
 * La tarjeta de Torre dice dónde emite; un script inline (footer-live.ts) la cambia en el
 * navegador si Torre está emitiendo. Los
 * enlaces legales llegan de la colección pages (legalLinks); sin ellos, van a Squarespace.
 * Los textos, el nombre del © y las redes son de «Ajustes del sitio» (loadSiteSettings); las
 * secciones de Explorar, en su orden y sin las ocultas, de «Navegación» (loadNavigation).
 * Si Torre oculta Comunidad ahí, su columna se queda sin el Tablero ni el Intercambio.
 */
export function SiteFooter({
  year,
  legal = LEGAL_LINKS,
  settings = DEFAULT_SETTINGS,
  sections = SECTIONS,
  places = [],
  planner = false,
}: {
  year: number
  legal?: NavLink[]
  settings?: SiteSettings
  sections?: Section[]
  /** Los sitios de Comunidad que están encendidos en este entorno (communityPlaces). */
  places?: NavLink[]
  /** El Planificador necesita las cuentas encendidas. */
  planner?: boolean
}) {
  // Ids propios: el catálogo /sistema pinta el pie una vez por tema y modo.
  const id = useId()
  const f = settings.footer
  const community = sections.some((sec) => sec.key === 'comunidad' && !sec.soon) ? places : []
  const channels = CHANNELS.map((key) => social(key, settings.socials))
  return (
    <footer className="site-ft">
      <div className="site-ft__in">
        <section className="ft-torre" aria-labelledby={`${id}-ft-torre`}>
          <StaticImg
            className="ft-torre__face"
            src="/img/torre/recorte.webp"
            width={136}
            height={136}
            alt=""
            loading="lazy"
          />
          <div>
            <h2 className="ft-torre__name" id={`${id}-ft-torre`}>
              {s.torre}
            </h2>
            <p className="ft-torre__bio">{f.bio}</p>
            {/* El script la cambia si Torre está en directo (footer-live.ts). */}
            <div
              className="ft-live"
              data-live-url={social('twitch', settings.socials).href}
              data-live-title={s.live.title}
              data-live-watch={s.live.watch}
              data-live-new-tab={newTab}
              dangerouslySetInnerHTML={{
                __html: liveCardHtml({ title: f.liveTitle, text: f.liveText }),
              }}
            />
            <script dangerouslySetInnerHTML={{ __html: footerLiveScript }} />
          </div>
        </section>

        <nav className="ft-explore" aria-labelledby={`${id}-ft-explore`}>
          <h2 className="ft-eyebrow" id={`${id}-ft-explore`}>
            {s.explore}
          </h2>
          <ul role="list">
            {exploreLinks(sections, planner).map(({ name, href }) => (
              <li key={href}>
                <a href={href}>{name}</a>
              </li>
            ))}
          </ul>
        </nav>

        <section className="ft-com" aria-labelledby={`${id}-ft-com`}>
          <h2 className="ft-eyebrow" id={`${id}-ft-com`}>
            {s.community}
          </h2>
          {community.length > 0 && (
            <ul className="ft-places" role="list">
              {community.map(({ name, href, image }) => (
                <li key={href}>
                  <a href={href}>
                    {image && (
                      <StaticImg src={image.src} width={28} height={28} alt="" loading="lazy" />
                    )}
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <a className="ft-join" href={social('discord', settings.socials).href} {...NEW_TAB}>
            <span className="ft-join__i" aria-hidden="true">
              <SocialIcon name="discord" />
            </span>
            <span>
              <span className="ft-join__t">{f.discordTitle}</span>
              <span className="ft-join__d">{f.discordText}</span>
            </span>
            <NewTabNote />
          </a>
          <a className="ft-kofi" href={settings.socials.kofi.url} {...NEW_TAB}>
            <SocialIcon name="kofi" />
            <span>
              <span className="ft-kofi__t">{f.kofiTitle}</span>
              <span className="ft-kofi__d">{f.kofiText}</span>
            </span>
            <NewTabNote />
          </a>
          <h3 className="ft-h3">{s.follow}</h3>
          <ul className="slots" role="list">
            {channels.map((c) => (
              <li key={c.key}>
                <a className="slot" href={c.href} {...NEW_TAB}>
                  <span className="slot__w" aria-hidden="true">
                    <SocialIcon name={c.key} />
                  </span>
                  <span className="slot__n">{c.name}</span>
                  <span className="slot__h">{c.handle}</span>
                  <NewTabNote />
                </a>
              </li>
            ))}
          </ul>
          <a className="ft-up" href={`#${TOP_ANCHOR}`}>
            <UpIcon />
            {s.up}
          </a>
        </section>
      </div>

      <div className="site-ft__legal">
        <Lockup size="footer" />
        <nav className="ft-legal" aria-label={s.legal}>
          {legal.map((l) => (
            <a key={l.href} href={l.href}>
              {l.name}
            </a>
          ))}
        </nav>
        <p className="ft-copy">{s.copyright(year, settings.name)}</p>
        <p className="ft-disc">{f.disclaimer}</p>
        <p className="ft-disc ft-credit">
          {gameDataCredit.text}{' '}
          <SiteOrWebLink href={gameDataCredit.source.href}>
            {gameDataCredit.source.name}
          </SiteOrWebLink>
          .
        </p>
      </div>
    </footer>
  )
}
