import type { CSSProperties } from 'react'

import { type Section, SECTIONS } from '@/components/site/nav'
import { ArrowIcon } from '@/components/site/icons'
import { StaticImg } from '@/components/site/StaticImg'
import { Picture } from '@/components/ui/Picture'
import type { WorldZone } from '@/lib/achievements/world'
import { METALOGROS_PATH } from '@/lib/achievements/page'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'

import { GoLink } from '../GoLink'
import { ownMapArt, worldArt, zoneArt, zoneThumb } from '../scene-art'
import { SceneImg } from '../SceneImg'
import { homeStrings } from '../strings'
import { OWN_MAPS, WORLD_VIEWS } from './views'

const s = homeStrings.world

const EGGS = [
  'dofus-esmeralda',
  'dofus-plateado',
  'dofus-purpura',
  'dofus-ocre',
  'dofus-de-los-hielos',
  'dofus-vulbis',
  'dofus-zanahowia',
  'dofus-turquesa',
  'dofus-vigilante',
  'dofus-marfil',
]

/** El archivo grande en el computador y el chico en el celular; el sitio lo da world-ui.ts. */
const WIDE_ONLY = '(min-width: 50rem) 2400px, 1px'

/**
 * Todas las guías sobre el mapamundi del juego (docs/agents/design/home.md): se elige una zona,
 * la cámara vuela hasta ella (world-ui.ts) y salen sus misiones más leídas. Incarnam, las
 * Dimensiones y el Selocalipsis abren el mapa que tienen en el juego. `sections` son las del menú:
 * sin la de Dofus no se enseña su camino.
 */
export function World({
  zones,
  sections = SECTIONS,
  dofusText = indexTextDefaults.home.areas.dofusText,
}: {
  zones: WorldZone[]
  sections?: Section[]
  dofusText?: IndexTexts['home']['areas']['dofusText']
}) {
  if (!zones.length) return null
  const dofus = sections.find(({ key, soon }) => key === 'dofus' && !soon)
  const onWorld = zones.filter(({ anchor }) => anchor in WORLD_VIEWS)
  const own = zones.filter(({ anchor }) => anchor in OWN_MAPS)
  return (
    <section className="home-sec world" aria-labelledby="h-world" data-home="world">
      <div className="home-wrap">
        <h2 id="h-world" className="home-h2 rv">
          {s.title}
        </h2>
        <p className="home-lead rv">{s.lead}</p>
      </div>
      <div className="world__stage">
        {/* El mapa es más grande que su ventana: lo que se sale es el resto del mundo. */}
        <div className="world__sky" aria-hidden="true" data-layout-lint-ignore="">
          <SceneImg art={worldArt} sizes={WIDE_ONLY} later className="world__map" />
          {onWorld.map(({ anchor }) => (
            <SceneImg
              key={anchor}
              art={zoneArt(anchor)}
              later
              className="world__zone"
              data-of={anchor}
            />
          ))}
          {onWorld.map(({ anchor, name }) => (
            <span key={anchor} className="world__pin" data-pin={anchor}>
              <span>{s.short[anchor] ?? name}</span>
            </span>
          ))}
          {own.map(({ anchor }) => (
            <SceneImg
              key={anchor}
              art={ownMapArt(anchor)}
              sizes={WIDE_ONLY}
              later
              className="world__own"
              data-of={anchor}
            />
          ))}
        </div>
        <div className="world__in">
          <div className="world__list" role="tablist" aria-label={s.zones}>
            {zones.map(({ anchor, name }, i) => (
              <button
                key={anchor}
                type="button"
                role="tab"
                id={`wz-${anchor}`}
                aria-controls={`wzp-${anchor}`}
                aria-selected={!i}
                tabIndex={i ? -1 : 0}
                data-zone={anchor}
              >
                <SceneImg art={zoneThumb(anchor)} />
                <span>{s.short[anchor] ?? name}</span>
              </button>
            ))}
          </div>
          <div className="world__panels">
            {zones.map(({ anchor, name, art, guides }, i) => (
              <div
                key={anchor}
                className="world__panel"
                role="tabpanel"
                id={`wzp-${anchor}`}
                aria-labelledby={`wz-${anchor}`}
                data-on={i ? undefined : ''}
              >
                {art && (
                  <Picture
                    image={art}
                    alt=""
                    sizes="12rem"
                    className={art.height / art.width < 1.2 ? 'is-short' : undefined}
                  />
                )}
                <div className="world__card">
                  <h3>{name}</h3>
                  {guides.length > 0 && (
                    <ul>
                      {guides.map(({ title, slug }) => (
                        <li key={slug}>
                          <a href={`/${slug}`}>{title}</a>
                        </li>
                      ))}
                    </ul>
                  )}
                  <GoLink href={`${METALOGROS_PATH}#${anchor}`}>{s.more}</GoLink>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="home-wrap">
        {dofus && (
          <a className="world__dofus" href={dofus.href}>
            <span className="world__eggs">
              {EGGS.map((egg, i) => (
                <StaticImg
                  key={egg}
                  src={`/img/game/dofus/${egg}.webp`}
                  width={128}
                  height={128}
                  loading="lazy"
                  style={{ '--i': i } as CSSProperties}
                />
              ))}
            </span>
            <span>
              <b>
                {s.dofus}
                <ArrowIcon className="go__arrow" />
              </b>
              <span>{dofusText}</span>
            </span>
          </a>
        )}
        <GoLink className="world__all" href={METALOGROS_PATH}>
          {s.all}
        </GoLink>
      </div>
    </section>
  )
}
