import type { CSSProperties } from 'react'

import { worldArt } from '@/components/home/scene-art'
import { pageSection } from '@/components/site/nav'
import { Disclosure } from '@/components/ui/Disclosure'
import { Picture } from '@/components/ui/Picture'
import type { ImageAsset } from '@/components/ui/types'
import type { IndexAchievement, IndexView, IndexZone } from '@/lib/achievements/metalogros'
import { LEVEL_BANDS } from '@/lib/achievements/metalogros-levels'
import { metalogrosStrings as s } from '@/lib/achievements/strings'
import { ownWorlds, PORTAL_SIZE, portalArt, ZONE_FIGURES } from '@/lib/achievements/zone-figures'
import { ZONE_FEET, ZONE_SHORT, ZONE_WORLDS } from '@/lib/achievements/zone-places'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'

// Solo su propia hoja: importar también game.css y achievement.css hacía que Turbopack
// partiera las de las guías y los logros en más trozos, y su LCP subía medio segundo.
import './metalogros.css'
import { CityGoal, CityOrders, CityPicker } from './MetalogrosCities'
import { ClassQuests } from './MetalogrosClasses'
import { MetalogrosIsland } from './MetalogrosIsland'

/** El JSON dentro de <script>: sin «<», para que ningún nombre pueda cerrar la etiqueta. */
/** Donde se dice cuántos salen (metalogros-find.ts): va justo tras el título y el buscador. */
const STATUS_ID = 'metalogros-st'
const forScript = (value: unknown) => JSON.stringify(value).replace(/</g, '\\u003c')
const joined = (parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' · ')

const LINE = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" aria-hidden="true">
      <path d={d} {...LINE} />
    </svg>
  )
}

const LensIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <g {...LINE} strokeWidth={1.8}>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </g>
  </svg>
)

const PinIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path
      d="M8 1.6a4.9 4.9 0 0 1 4.9 4.9c0 3.5-4.9 8-4.9 8s-4.9-4.5-4.9-8A4.9 4.9 0 0 1 8 1.6Z"
      {...LINE}
      strokeWidth={1.8}
    />
    <circle cx="8" cy="6.5" r="1.7" fill="currentColor" />
  </svg>
)

/** Quién la representa: su personaje o, sin él, el icono de su primer logro. */
const figureOf = (zone: IndexZone): ImageAsset | undefined =>
  zone.art ?? ZONE_FIGURES[zone.anchor] ?? zone.icon
/** Un icono o una criatura ancha no llenan el alto de una persona. */
const isLow = (image: ImageAsset) => image.height / image.width < 1.3

/** Una zona en la lista: su personaje, sus logros y sus niveles. Exportada para /sistema. */
export function ZoneRow({ zone }: { zone: IndexZone }) {
  const figure = figureOf(zone)
  const inner = (
    <>
      <span
        className="wm-row__f"
        aria-hidden="true"
        data-low={figure && isLow(figure) ? '' : undefined}
      >
        {figure && <Picture image={figure} alt="" sizes="64px" />}
      </span>
      <span className="wm-row__t">
        <b>{zone.name}</b>
        <small>
          {zone.off ? (
            s.preparing
          ) : (
            <span className="wm-row__m">
              {joined([zone.count, zone.levels && s.levels(zone.levels)])}
            </span>
          )}
        </small>
      </span>
    </>
  )
  return (
    <li>
      {zone.off ? (
        <div className="wm-row wm-row--off" aria-disabled="true">
          {inner}
        </div>
      ) : (
        // data-aliases: las anclas viejas que abren también esta zona (metalogros-zones.ts).
        <a
          className="wm-row"
          href={`#${zone.anchor}`}
          data-zone={zone.anchor}
          data-aliases={zone.aliases.join(' ') || undefined}
        >
          {inner}
        </a>
      )}
    </li>
  )
}

/**
 * Un logro de una zona. Lleva sus misiones (data-logro) y si pide algo más que ellas (data-mas),
 * para que el navegador sepa si un personaje lo completó (src/lib/achievements/completion.ts), y por
 * dónde pasa en el mapa (data-stops): el HTML es público y sale igual para todos.
 */
function AchievementRow({ achievement }: { achievement: IndexAchievement }) {
  const { name, href, icon, levels, stops } = achievement
  const inner = (
    <>
      <span className="wm-goal__i" aria-hidden="true">
        {icon && <Picture image={icon} alt="" />}
      </span>
      <span className="wm-goal__t">
        <b>{name}</b>
        <small>{href ? <span className="wm-goal__m">{achievement.meta}</span> : s.preparing}</small>
      </span>
    </>
  )
  return (
    <li
      className="wm-goal"
      data-levels={levels?.join('-')}
      data-stops={stops}
      data-off={href ? undefined : ''}
    >
      {href ? (
        <a href={href} data-logro={achievement.rows} data-mas={achievement.more && ''}>
          {inner}
        </a>
      ) : (
        <div aria-disabled="true">{inner}</div>
      )}
      {stops && (
        <button
          type="button"
          className="wm-goal__map"
          aria-pressed="false"
          aria-label={s.onMap(name)}
          title={s.onMapTitle}
          data-js-only=""
        >
          <PinIcon />
        </button>
      )}
    </li>
  )
}

/** Los logros de una zona. Exportada para /sistema. */
export function AchievementList({ achievements }: { achievements: IndexAchievement[] }) {
  return (
    <ul className="wm-goals" role="list">
      {achievements.map((achievement, index) =>
        achievement.cities ? (
          <CityGoal key={achievement.name} achievement={achievement} open={index === 0} />
        ) : (
          <AchievementRow key={achievement.name} achievement={achievement} />
        ),
      )}
    </ul>
  )
}

/**
 * Las guías de una zona que no son de ningún logro, en un <details> nativo y abierto: van al final, no
 * tapan nada. Exportada para /sistema.
 */
export function ZoneGuides({ zone }: { zone: IndexZone }) {
  return (
    <Disclosure
      className="wm-more"
      open
      summaryClassName="wm-more__s"
      summary={<h3>{zone.achievements.length ? s.otherGuides : s.guides}</h3>}
    >
      <ul role="list">
        {zone.guides.map((guide) => (
          <li key={guide.href} data-levels={guide.level && `${guide.level}-${guide.level}`}>
            <a href={guide.href}>{guide.name}</a>
            {guide.meta && <small>{guide.meta}</small>}
          </li>
        ))}
      </ul>
    </Disclosure>
  )
}

/** Una zona abierta. Sin JavaScript salen todas, bajo la lista. */
function Zone({ zone }: { zone: IndexZone }) {
  const title = `zona-${zone.anchor}`
  const orders = zone.achievements.filter(({ order }) => order)
  const goals = zone.achievements.filter(({ order }) => !order)
  return (
    <section
      className="wm-zone"
      id={zone.anchor}
      data-zone={zone.anchor}
      aria-labelledby={title}
      data-own={ownWorlds[zone.anchor]?.join(' ')}
    >
      <header className="wm-zone__h">
        <h2 id={title} tabIndex={-1}>
          {zone.name}
        </h2>
        <p>
          {zone.cities ? s.cityLead : joined([zone.counts, zone.levels && s.levels(zone.levels)])}
        </p>
        {zone.prep && <p>{zone.prep}</p>}
      </header>
      {zone.cities && <CityPicker />}
      {zone.classes && <ClassQuests quests={zone.classes} />}
      {goals.length > 0 && <AchievementList achievements={goals} />}
      {orders.length > 0 && <CityOrders achievements={orders} />}
      {zone.guides.length > 0 && <ZoneGuides zone={zone} />}
    </section>
  )
}

/** El personaje de una zona, de pie en ella; el de una con mundo propio, sobre su portal. */
function Pin({ zone }: { zone: IndexZone }) {
  const [x, y] = ZONE_FEET[zone.anchor]!
  const figure = figureOf(zone)
  const portal = zone.anchor in ZONE_WORLDS
  return (
    <a
      className="wm-pin"
      href={`#${zone.anchor}`}
      tabIndex={-1}
      data-zone={zone.anchor}
      data-portal={portal ? '' : undefined}
      data-low={figure && isLow(figure) ? '' : undefined}
      data-at={`${x},${y}`}
      style={{ '--x': `${x / 100}%`, '--y': `${y / 96.64}%` } as CSSProperties}
    >
      {portal && (
        // eslint-disable-next-line @next/next/no-img-element -- un solo tamaño, ya en AVIF
        <img
          className="wm-pin__po"
          src={portalArt(zone.anchor)}
          width={PORTAL_SIZE}
          height={PORTAL_SIZE}
          alt=""
          decoding="async"
          loading="lazy"
        />
      )}
      <span className="wm-pin__f">{figure && <Picture image={figure} alt="" sizes="64px" />}</span>
      <span className="wm-pin__n">{ZONE_SHORT[zone.anchor] ?? zone.name}</span>
    </a>
  )
}

function SearchField({
  id,
  label,
  placeholder,
}: {
  id: string
  label: string
  placeholder: string
}) {
  return (
    <div className="wm-search">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <LensIcon />
      <input
        id={id}
        type="search"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        placeholder={placeholder}
      />
      <button type="button" className="wm-search__x" aria-label={s.clear} hidden>
        <Icon d="M4 4l8 8M12 4l-8 8" />
      </button>
    </div>
  )
}

/** En qué nivel empiezan. Fuera filtra las zonas y dentro de una, sus logros. */
function LevelBands({ name }: { name: string }) {
  return (
    <fieldset className="wm-level">
      <legend>{s.bandLabel}</legend>
      <div className="wm-level__f">
        <span className="wm-level__p" aria-hidden="true" />
        {LEVEL_BANDS.map((band) => (
          <label key={band}>
            <input type="radio" name={name} value={band} defaultChecked={!band} />
            <span>{!band ? s.allBands : band === '200-200' ? '200' : band}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/**
 * El índice de metalogros (docs/agents/design/achievements-dofus.md, Metalogros index): el mapa del
 * mundo del juego con el personaje de cada zona, y al lado la lista. Elegir una lleva la cámara a
 * ella y la lista pasa a ser la de sus logros. Sin JavaScript, la lista enlaza a la de cada zona,
 * que va debajo, y no se ven el buscador ni el nivel.
 */
export function MetalogrosIndex({
  view,
  media,
  texts = indexTextDefaults.metalogros,
}: {
  view: IndexView
  /** El dominio de las teselas del mapa; vacío donde no lo hay (local y pruebas). */
  media: string
  /** El título y la entradilla, de «Portada e índices». */
  texts?: IndexTexts['metalogros']
}) {
  const live = view.sections.flatMap((section) => section.zones.filter((zone) => !zone.off))
  // De atrás hacia delante: el que está más al sur tapa al de detrás.
  const pins = live
    .filter((zone) => zone.anchor in ZONE_FEET)
    .sort((a, b) => ZONE_FEET[a.anchor]![1] - ZONE_FEET[b.anchor]![1])
  return (
    <main id="contenido" className="wm" {...pageSection('misiones')}>
      {/* La primera pintura espera a la columna: en el móvil el título va encima del mapa y en el HTML,
          detrás. Sin esto, con la página a medias salía el mapa solo y bajaba de golpe. */}
      <link rel="expect" href={`#${STATUS_ID}`} blocking="render" />
      <div className="wm__stage">
        <div className="wm__map" data-media={media}>
          <div className="wm__canvas" aria-hidden="true">
            <div className="wm__world">
              {/* eslint-disable-next-line @next/next/no-img-element -- AVIF del repo, en dos anchos */}
              <img
                src={worldArt.src}
                srcSet={worldArt.srcSet}
                sizes="(min-width: 64rem) 60vw, 100vw"
                width={worldArt.width}
                height={worldArt.height}
                alt=""
                fetchPriority="high"
              />
            </div>
            <svg className="wm__svg" />
            <div className="wm__pins">
              {pins.map((zone) => (
                <Pin key={zone.anchor} zone={zone} />
              ))}
            </div>
            <div className="wm__own" />
          </div>
          <div className="wm__figure" aria-hidden="true" />
        </div>

        <div className="wm__panel">
          <header className="wm__head">
            <h1>{texts.title}</h1>
            <p className="wm__lead">{texts.lead}</p>
            {/* Con quién juegas y lo que lleva (Premium): el HTML es el mismo para todos y esto lo
                llena su isla (metalogros-progress.ts). */}
            <div className="mt-who" />
            <div className="wm__find" data-js-only="">
              <SearchField
                id="metalogros-q"
                label={s.searchLabel}
                placeholder={s.searchPlaceholder}
              />
              <LevelBands name="nivel" />
            </div>
          </header>

          <div className="wm__lists">
            <p className="sr-only" id={STATUS_ID} role="status" />
            <div className="wm__results" hidden />
            {view.sections
              .filter((section) => section.zones.length > 0)
              .map((section) => (
                <section
                  key={section.key}
                  className="wm-list"
                  aria-labelledby={`grupo-${section.key}`}
                >
                  <h2 id={`grupo-${section.key}`}>{section.title}</h2>
                  <ul role="list">
                    {section.zones.map((zone) => (
                      <ZoneRow key={zone.anchor} zone={zone} />
                    ))}
                  </ul>
                </section>
              ))}
          </div>

          <div className="wm__zones">
            <button type="button" className="wm__back" data-js-only="">
              <Icon d="M13.5 8h-11M7 3.5 2.5 8 7 12.5" />
              {s.allZones}
            </button>
            {live.map((zone) => (
              <Zone key={zone.anchor} zone={zone} />
            ))}
          </div>
          {/* Va dentro de la zona abierta que tiene muchos logros (metalogros-find.ts). */}
          <div className="wm__tools" hidden>
            <SearchField
              id="metalogros-qz"
              label={s.zoneSearchLabel}
              placeholder={s.zoneSearchPlaceholder}
            />
            <LevelBands name="nivel-zona" />
          </div>
        </div>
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
