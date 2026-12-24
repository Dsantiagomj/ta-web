import type { CSSProperties } from 'react'

import { PREMIUM_HREF, premiumStrings } from '@/components/members/premium/PremiumLock'
import { LockIcon } from '@/components/members/row-icons'
import { pageSection } from '@/components/site/nav'
import { Card, CardFoil } from '@/components/ui/Card'
import { Disclosure } from '@/components/ui/Disclosure'
import { Picture } from '@/components/ui/Picture'
import type { IndexAchievement, IndexView, IndexZone } from '@/lib/achievements/metalogros'
import { metalogrosStrings as s } from '@/lib/achievements/strings'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'

// Solo su propia hoja: importar también game.css y achievement.css hacía que Turbopack
// partiera las de las guías y los logros en más trozos, y su LCP subía medio segundo.
import './metalogros.css'
import { MetalogrosIsland } from './MetalogrosIsland'

/** El JSON dentro de <script>: sin «<», para que ningún nombre pueda cerrar la etiqueta. */
const forScript = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="7" cy="7" r="4.5" />
        <path d="M10.5 10.5L14 14" />
      </g>
    </svg>
  )
}

/** El arte de la ficha: el representante sobre su suelo, o el icono del primer logro. */
function ZoneArt({ zone, className }: { zone: IndexZone; className: string }) {
  if (zone.art) {
    return (
      <span className={className} aria-hidden="true">
        <Picture image={zone.art} alt="" sizes="96px" />
      </span>
    )
  }
  if (zone.icon) {
    return (
      <span className={`${className} ${className}--icon`} aria-hidden="true">
        <span className="well">
          <Picture image={zone.icon} alt="" />
        </span>
      </span>
    )
  }
  return <span className={`${className} ${className}--none`} aria-hidden="true" />
}

/** La línea del candado de los logros por personaje. Exportada para el catálogo /sistema. */
export function CharacterLock() {
  return (
    <p className="mt-lock">
      <span className="mt-lock__i">
        <LockIcon />
      </span>
      <span>
        {s.characterLock} <a href={PREMIUM_HREF}>{premiumStrings.seePremium}</a>
      </span>
    </p>
  )
}

/** Exportada para el catálogo /sistema. */
export function Tile({ zone }: { zone: IndexZone }) {
  const inner = (
    <>
      <ZoneArt zone={zone} className="zart" />
      <span className="vd-tile__n">{zone.name}</span>
      {zone.count && <span className="vd-tile__c">{zone.count}</span>}
      {zone.preparing && <span className="ztag">{s.preparing}</span>}
    </>
  )
  // Sin nada publicado: se ve, en el orden de lectura, sin enlace ni panel.
  return (
    <li className="vd-cell">
      {zone.off ? (
        <Card variant="tile" off className="vd-tile vd-tile--off" data-zone={zone.anchor}>
          {inner}
        </Card>
      ) : (
        // Se inclina hacia el ratón (data-tilt, MetalogrosIsland) con un brillo de su tono.
        // data-aliases: las anclas viejas que abren también esta zona (MetalogrosIsland).
        <Card
          variant="tile"
          className="vd-tile"
          href={`#${zone.anchor}`}
          data-zone={zone.anchor}
          data-aliases={zone.aliases.join(' ') || undefined}
          tilt
        >
          {inner}
          <CardFoil className="vd-tile__foil" />
        </Card>
      )}
    </li>
  )
}

/**
 * Un logro del panel: una fila de la lista, sin caja, entera un enlace; En preparación, sin
 * enlace y con su etiqueta. Lleva sus misiones (data-logro) y si pide algo más que ellas (data-mas),
 * para que el navegador sepa si un personaje lo completó (src/lib/achievements/completion.ts):
 * el HTML es público y sale igual para todos.
 */
function AchievementRow({ achievement }: { achievement: IndexAchievement }) {
  const inner = (
    <>
      <span className="well arow__icon" aria-hidden="true">
        {achievement.icon && <Picture image={achievement.icon} alt="" />}
      </span>
      <span className="arow__txt">
        <span className="arow__n">{achievement.name}</span>
        {achievement.meta && <span className="arow__m">{achievement.meta}</span>}
        {achievement.off && <span className="arow__prep">{s.preparing}</span>}
      </span>
    </>
  )
  return (
    <li>
      {achievement.href ? (
        <a
          className="arow"
          href={achievement.href}
          data-logro={achievement.rows}
          data-mas={achievement.more && ''}
        >
          {inner}
        </a>
      ) : (
        <div className="arow arow--off" aria-disabled="true">
          {inner}
        </div>
      )}
    </li>
  )
}

/**
 * Los logros de una zona: una columna en el móvil y dos desde 40rem de panel, que se leen de
 * arriba abajo (--rows filas, como «Las misiones, en orden»). Exportada para /sistema.
 */
export function AchievementList({ achievements }: { achievements: IndexAchievement[] }) {
  return (
    <ul
      className="alist"
      role="list"
      style={{ '--rows': Math.ceil(achievements.length / 2) } as CSSProperties}
    >
      {achievements.map((achievement) => (
        <AchievementRow key={achievement.name} achievement={achievement} />
      ))}
    </ul>
  )
}

/**
 * Las guías sueltas de una zona, en un <details> nativo: plegado si son muchas
 * (zone.guidesFolded), abierto si no. Exportada para /sistema.
 */
export function ZoneGuides({ zone }: { zone: IndexZone }) {
  return (
    <Disclosure
      className="zmore"
      open={!zone.guidesFolded}
      summaryClassName="zmore__s"
      summary={<h3 className="zmore__k">{zone.achievements.length ? s.otherGuides : s.guides}</h3>}
    >
      <ul className="zone__guides" role="list">
        {zone.guides.map((guide) => (
          <li key={guide.href}>
            <a className="idx__link" href={guide.href}>
              {guide.name}
            </a>
          </li>
        ))}
      </ul>
    </Disclosure>
  )
}

/** La lista de una zona: sin JavaScript va bajo las fichas; con él, es el contenido del panel. */
function ZoneDetail({ zone }: { zone: IndexZone }) {
  return (
    <section className="vd-zone" id={zone.anchor} data-zone={zone.anchor}>
      <header className="zone__head">
        <ZoneArt zone={zone} className="giverart vd-zart" />
        <div>
          <h2 className="zone__t" tabIndex={-1}>
            {zone.name}
          </h2>
          {zone.counts && <p className="zone__c">{zone.counts}</p>}
          {zone.prep && <p className="zone__prep">{zone.prep}</p>}
        </div>
      </header>
      {zone.achievements.length > 0 && <AchievementList achievements={zone.achievements} />}
      {zone.guides.length > 0 && <ZoneGuides zone={zone} />}
    </section>
  )
}

/**
 * El índice de metalogros, variante D «Buscador + mosaico» (DESIGN.md, Metalogros index): el
 * buscador arriba y las zonas en fichas con su representante, en tres grupos. Sin JavaScript
 * las fichas son enlaces a la lista de cada zona, que va debajo; con la isla, una ficha abre
 * esa lista en un panel a lo ancho de su fila y el buscador busca zonas, logros y misiones.
 */
export function MetalogrosIndex({
  view,
  texts = indexTextDefaults.metalogros,
}: {
  view: IndexView
  /** El título y la entradilla, de «Portada e índices». */
  texts?: IndexTexts['metalogros']
}) {
  const zones = view.sections.flatMap((section) => section.zones)
  return (
    <main id="contenido" className="idx vd" {...pageSection('misiones')}>
      <header className="idx__head">
        <h1 className="idx__t">{texts.title}</h1>
        <p className="idx__lead">{texts.lead}</p>
        <p className="idx__stats">{view.stats}</p>
        {/* Los logros de cada personaje (Premium): el HTML es el mismo para todos y
            `html[data-premium]` decide con CSS qué se ve. Sin Premium, la línea del candado; con
            él, el hueco que llena su isla (metalogros-progress.ts). */}
        <CharacterLock />
        <div className="mt-who" />
      </header>

      <div className="combo" data-js-only="">
        <label className="combo__l" htmlFor="metalogros-q">
          {s.searchLabel}
        </label>
        <div className="combo__box">
          <SearchIcon />
          <input
            id="metalogros-q"
            type="text"
            role="combobox"
            aria-expanded="false"
            aria-controls="metalogros-list"
            aria-autocomplete="list"
            aria-describedby="metalogros-st"
            autoComplete="off"
            spellCheck={false}
            placeholder={s.searchPlaceholder}
          />
          <ul
            id="metalogros-list"
            className="combo__list"
            role="listbox"
            aria-label={s.results}
            hidden
          />
        </div>
        <p className="combo__st" id="metalogros-st" role="status" />
      </div>

      {view.sections
        .filter((section) => section.zones.length > 0)
        .map((section) => (
          <section key={section.key} className="vd-group" aria-labelledby={`grupo-${section.key}`}>
            <h2 className="vd-group__h" id={`grupo-${section.key}`}>
              {section.title} <span className="vd-group__n">{section.zones.length}</span>
            </h2>
            <p className="vd-group__d">{section.description}</p>
            <ul className="vd-grid" role="list">
              {section.zones.map((zone) => (
                <Tile key={zone.anchor} zone={zone} />
              ))}
            </ul>
          </section>
        ))}

      <div className="vd-zones">
        {zones
          .filter((zone) => !zone.off)
          .map((zone) => (
            <ZoneDetail key={zone.anchor} zone={zone} />
          ))}
      </div>
      <script
        type="application/json"
        id="metalogros-data"
        dangerouslySetInnerHTML={{ __html: forScript(view.search) }}
      />
      <MetalogrosIsland />
    </main>
  )
}
