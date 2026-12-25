import type { ReactNode } from 'react'

import {
  type NavLink,
  type Section,
  type SectionKey,
  SECTIONS,
  section,
  social,
} from '@/components/site/nav'
import { SocialIcon } from '@/components/site/icons'
import { NEW_TAB, NewTabNote } from '@/components/site/NewTab'
import { StaticImg } from '@/components/site/StaticImg'
import { Amount } from '@/components/ui/Amount'
import { Picture } from '@/components/ui/Picture'
import { PLANNER_HREF } from '@/lib/planner/client/strings'
import type { SiteGuideCounts } from '@/lib/site/counts'
import { indexTextDefaults, type IndexTexts, type SiteSocials } from '@/lib/site-copy/defaults'

import {
  ASTRUB,
  CAST,
  CLASS_HEADS,
  CROCANTERIA,
  CREW,
  CRUNCHIDOR,
  DOFUS_TRIO,
  GAME_MAP,
  ROUTE_EGGS,
} from './art'
import { homeStrings } from './strings'

const s = homeStrings.areas

type CardProps = {
  title: string
  text: ReactNode
  art: ReactNode
  /** «big» es el cartel de arriba; «small», las tarjetas de tres en fila. */
  size?: 'big' | 'small'
  /** Lo que va debajo de la frase: los sitios de Comunidad. */
  children?: ReactNode
}

const SIZE_CLASS = { big: ' areas__big', small: ' area--small' }

/**
 * Una tarjeta: el enlace es el texto de su h3, así que su nombre es el título; la frase la
 * describe (aria-describedby) y el ::after del enlace cubre la tarjeta entera, que sigue
 * siendo un solo enlace y una sola parada de tabulador. Sin página propia (Comunidad), el
 * título es solo texto y los enlaces van debajo.
 */
function Card({
  name,
  accent,
  href,
  title,
  text,
  art,
  size,
  children,
}: CardProps & { name: string; accent: string; href?: string }) {
  const id = `area-${name}`
  return (
    <li
      className={`area${size ? SIZE_CLASS[size] : ''} area--${name}`}
      style={{ '--color-section': accent } as React.CSSProperties}
    >
      <span className="area__art">{art}</span>
      <h3 className="area__t">
        {href ? (
          <a className="area__a" href={href} aria-describedby={id}>
            {title}
          </a>
        ) : (
          title
        )}
      </h3>
      <p className="area__d" id={id}>
        {text}
      </p>
      {children}
    </li>
  )
}

/**
 * La tarjeta de una sección del menú, con su enlace y su color. La que Torre ocultó en
 * «Navegación» o tiene en «Próximamente» no sale, como en el menú.
 */
function Area({
  sections,
  sectionKey,
  ...card
}: CardProps & { sections: Section[]; sectionKey: SectionKey }) {
  const sec = sections.find((item) => item.key === sectionKey)
  if (!sec || sec.soon) return null
  return <Card name={sectionKey} accent={sec.accent} href={sec.href} {...card} />
}

const lazyImg = { loading: 'lazy', width: 128, height: 128 } as const

/**
 * «Qué vas a encontrar» (DESIGN.md, Home): primero el cartel de las misiones a todo el ancho,
 * cuatro PNJ en la plaza de Astrub con las cifras de las guías publicadas y de sus logros;
 * después Guías de Dofus y Checklists, y debajo, de tres en fila, Planificador, Juegos y
 * Comunidad. En el móvil van de dos en dos con solo el título, y Comunidad en su fila con sus
 * enlaces. Clases y Mazmorras esperan a que Torre les quite «Próximamente». Las cifras son las
 * de la cabecera (loadSiteCounts), así que nunca discrepan. Los textos de Torre son de «Portada
 * e índices» y qué tarjetas salen es de «Navegación», como en el menú; el orden es el del diseño.
 */
export function Areas({
  counts,
  texts = indexTextDefaults.home.areas,
  sections = SECTIONS,
  planner = false,
  places = [],
  socials,
}: {
  counts: SiteGuideCounts
  texts?: IndexTexts['home']['areas']
  /** Las secciones de «Navegación» que salen (resolveNavigation). */
  sections?: Section[]
  /** El planificador es de las cuentas: sale donde están encendidas. */
  planner?: boolean
  /** Los sitios de Comunidad que están encendidos en este entorno (communityPlaces). */
  places?: NavLink[]
  socials?: SiteSocials
}) {
  const discord = social('discord', socials)
  return (
    <section className="home-sec" aria-labelledby="h-areas">
      <div className="home-wrap">
        <h2 id="h-areas" className="home-h2 rv">
          {texts.title}
        </h2>
        <ul className="areas" role="list">
          <Area
            sections={sections}
            size="big"
            sectionKey="misiones"
            title={s.quests}
            text={s.questsText(
              <span key="guides" className="fig">
                <Amount value={counts.guides} />
              </span>,
              <span key="achievements" className="fig">
                <Amount value={counts.achievements} />
              </span>,
              counts,
              texts.questsText,
            )}
            art={
              <>
                <span className="area__zone">
                  <Picture
                    image={ASTRUB}
                    alt=""
                    className="area__scene"
                    sizes="(min-width: 87.5rem) 1304px, calc(100vw - 48px)"
                  />
                </span>
                <span className="cast">
                  {CAST.map((npc, i) => (
                    <Picture
                      key={npc.src}
                      image={npc}
                      alt=""
                      className={`cast__p cast__p--${i + 1}`}
                    />
                  ))}
                </span>
              </>
            }
          />
          <Area
            sections={sections}
            sectionKey="dofus"
            title={s.dofus}
            text={texts.dofusText}
            art={
              <span className="area__zone area__zone--plain">
                <span className="trio-eggs">
                  {DOFUS_TRIO.map((src) => (
                    <StaticImg key={src} src={src} {...lazyImg} />
                  ))}
                </span>
              </span>
            }
          />
          <Area
            sections={sections}
            sectionKey="checklists"
            title={s.checklists}
            text={texts.checklistsText}
            art={
              <span className="area__zone area__zone--plain">
                {/* Fuera de la revisión de la maquetación: es un dibujo de una checklist, oculto
                    a los lectores de pantalla; sus filas se cortan con puntos suspensivos a
                    propósito, como en una miniatura. */}
                <span className="mini" aria-hidden="true" data-layout-lint-ignore="">
                  <span className="mini__bar">
                    <span />
                  </span>
                  {s.checklistsRows.map((row) => (
                    <span key={row.n} className={row.done ? 'mini__row is-done' : 'mini__row'}>
                      <span className="mini__box" />
                      <span className="mini__n">{row.n}</span>
                      <span className="mini__t">
                        <b>{row.zone}</b> {row.quest}
                      </span>
                    </span>
                  ))}
                </span>
              </span>
            }
          />
          {planner && (
            <Card
              name="planificador"
              accent={section('dofus').accent}
              href={PLANNER_HREF}
              size="small"
              title={s.planner}
              text={s.plannerText}
              art={
                <span className="area__zone area__zone--plain">
                  {/* Fuera de la revisión de la maquetación, como la miniatura de la checklist: es
                      un dibujo oculto a los lectores de pantalla y sus paradas no parten línea. */}
                  <span className="route" aria-hidden="true" data-layout-lint-ignore="">
                    <span className="route__eggs">
                      {ROUTE_EGGS.map((src) => (
                        <StaticImg key={src} src={src} {...lazyImg} />
                      ))}
                    </span>
                    {s.plannerRoute.map((stop, i) => (
                      <span key={stop} className="route__stop">
                        <span className="route__n">{i + 1}</span>
                        {stop}
                      </span>
                    ))}
                  </span>
                </span>
              }
            />
          )}
          <Area
            sections={sections}
            sectionKey="juegos"
            size="small"
            title={s.games}
            text={s.gamesText}
            art={
              <>
                <span className="area__zone">
                  <Picture
                    image={GAME_MAP}
                    alt=""
                    className="area__scene"
                    sizes="(min-width: 64rem) 416px, calc(50vw - 22px)"
                  />
                </span>
                <Picture image={CRUNCHIDOR} alt="" className="area__fig area__fig--shade" />
              </>
            }
          />
          <Area
            sections={sections}
            sectionKey="comunidad"
            size="small"
            title={s.community}
            text={s.communityText}
            art={
              <span className="area__zone area__zone--plain">
                <span className="crew">
                  {CREW.map((src) => (
                    <span key={src} className="crew__face">
                      <StaticImg src={src} loading="lazy" width={64} height={64} />
                    </span>
                  ))}
                  <StaticImg
                    className="crew__board"
                    src="/img/game/tablero.webp"
                    loading="lazy"
                    width={64}
                    height={64}
                  />
                </span>
              </span>
            }
          >
            <p className="area__links">
              {places.map(({ name, href }) => (
                <a key={href} href={href}>
                  {name}
                </a>
              ))}
              <a href={discord.href} {...NEW_TAB}>
                <SocialIcon name="discord" />
                {discord.name}
                <NewTabNote />
              </a>
            </p>
          </Area>
          <Area
            sections={sections}
            sectionKey="clases"
            size="small"
            title={s.classes}
            text={texts.classesText}
            art={
              <span className="area__zone area__zone--plain">
                <span className="heads">
                  {CLASS_HEADS.map((src) => (
                    <span key={src} className="heads__slot">
                      <StaticImg src={src} loading="lazy" width={64} height={64} />
                    </span>
                  ))}
                </span>
              </span>
            }
          />
          <Area
            sections={sections}
            sectionKey="mazmorras"
            size="small"
            title={s.dungeons}
            text={texts.dungeonsText}
            art={
              <>
                <span className="area__zone">
                  <Picture
                    image={CROCANTERIA}
                    alt=""
                    className="area__scene"
                    sizes="(min-width: 64rem) 416px, calc(50vw - 22px)"
                  />
                </span>
                <Picture image={CRUNCHIDOR} alt="" className="area__fig" />
              </>
            }
          />
        </ul>
      </div>
    </section>
  )
}
