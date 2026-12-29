import { useId } from 'react'

import { Lockup } from '@/components/brand/Lockup'

import { SocialIcon, UpIcon } from './icons'
import { NEWS_PATH } from '@/lib/news/path'
import { resolveSiteSettings, type SiteSettings } from '@/lib/site-copy/resolve'

import { footerLiveScript, liveCardHtml } from './footer-live'
import { handCards } from './hand/cards'
import { Hand } from './hand/Hand'
import { LEGAL_LINKS, type NavLink, type Section, SECTIONS, social, TOP_ANCHOR } from './nav'
import { NEW_TAB, NewTabNote, SiteOrWebLink } from './NewTab'
import { StaticImg } from './StaticImg'
import { gameDataCredit, siteShellStrings } from './strings'
import './site.css'

const DEFAULT_SETTINGS = resolveSiteSettings(null)

const s = siteShellStrings.footer
const newTab = siteShellStrings.newTab
/** Las páginas que no son una sección del panel. */
const MORE: NavLink[] = [
  { name: s.premium, href: '/premium' },
  { name: s.news, href: NEWS_PATH },
]
const CHANNELS = ['twitch', 'kick', 'youtube'] as const

/**
 * El pie de todo el sitio (docs/agents/design/shell.md, Footer). Arriba, la mano de cartas: una
 * por cada sitio de la web, que siguen a «Navegación» (sin las secciones que Torre oculta) y a lo
 * que está encendido en este entorno. Debajo, la mesa: Torre con los directos y sus canales
 * (en la portada no, que ya lo cuenta), Premium, Novedades, el Discord y el Ko-fi. Al final, la
 * banda legal. Cada enlace sale una sola vez.
 * La tarjeta de Torre dice dónde emite; un script inline (footer-live.ts) la cambia en el
 * navegador si está emitiendo. Los enlaces legales llegan de la colección pages (legalLinks);
 * sin ellos, van a Squarespace. Los textos, el nombre del © y las redes son de «Ajustes del
 * sitio» (loadSiteSettings).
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
  /** Las cuentas abiertas a todos: el Planificador y lo demás que las necesita. */
  planner?: boolean
}) {
  // Ids propios: el catálogo /sistema pinta el pie una vez por tema y modo.
  const id = useId()
  const f = settings.footer
  const channels = CHANNELS.map((key) => social(key, settings.socials))
  return (
    <footer className="site-ft">
      <Hand id={`${id}-hand`} cards={handCards({ sections, places, planner })} />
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
          <ul className="ft-channels" role="list">
            {channels.map((c) => (
              <li key={c.key}>
                <a href={c.href} {...NEW_TAB}>
                  <SocialIcon name={c.key} />
                  <span>
                    <b>{c.name}</b> <small>{c.handle}</small>
                  </span>
                  <NewTabNote />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <ul className="ft-more" role="list">
          {MORE.map(({ name, href }) => (
            <li key={href}>
              <a href={href}>{name}</a>
            </li>
          ))}
        </ul>
        <div className="ft-join">
          <a
            className="ft-btn ft-btn--discord"
            href={social('discord', settings.socials).href}
            {...NEW_TAB}
          >
            <SocialIcon name="discord" />
            {f.discordTitle}
            <NewTabNote />
          </a>
          <a className="ft-btn ft-btn--kofi" href={settings.socials.kofi.url} {...NEW_TAB}>
            <SocialIcon name="kofi" />
            {f.kofiTitle}
            <NewTabNote />
          </a>
        </div>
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
        <a className="ft-up" href={`#${TOP_ANCHOR}`}>
          {s.up}
          <UpIcon />
        </a>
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
