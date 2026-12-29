import type { CSSProperties } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { Picture } from '@/components/ui/Picture'
import type { Lineup as Sheets, LineupSheet } from '@/lib/checklists/lineup'
import { indexTextDefaults, type IndexTexts } from '@/lib/site-copy/defaults'

import { GoLink } from '../GoLink'
import { landscape, npc } from '../scene-art'
import { SceneImg } from '../SceneImg'
import { homeStrings } from '../strings'
import { LINEUP } from './cast'

const s = homeStrings.lineup

/** Las paradas por fila: en el computador y en el celular. */
const WIDE = 12
const NARROW = 6

/** El camino va y vuelve, como un tablero: la columna, la fila y de dónde llega la raya. */
const spot = (i: number, columns: number) => {
  const row = Math.floor(i / columns)
  const back = row % 2 === 1
  return {
    column: back ? columns - (i % columns) : (i % columns) + 1,
    row: row + 1,
    from: i === 0 ? 'start' : i % columns === 0 ? 'above' : back ? 'right' : 'left',
  }
}

const Road = ({ stops }: Extract<LineupSheet, { kind: 'road' }>) => (
  <>
    <p className="lineup__h">{s.road}</p>
    <ol className="lineup__road" role="list">
      {stops.map(({ n, name, egg }, i) => {
        const [wide, narrow] = [spot(i, WIDE), spot(i, NARROW)]
        const style = {
          '--i': i,
          '--c12': wide.column,
          '--r12': wide.row,
          '--c6': narrow.column,
          '--r6': narrow.row,
        } as CSSProperties
        return (
          <li
            key={`${n}-${name}`}
            className="lineup__stop"
            data-wide={wide.from}
            data-narrow={narrow.from}
            style={style}
            title={name}
          >
            <Picture image={egg} alt={s.stop(name)} sizes="4.125rem" />
            <small>{n}</small>
          </li>
        )
      })}
    </ol>
  </>
)

const Steps = ({
  href,
  steps,
  zones,
}: Extract<LineupSheet, { kind: 'steps' }> & { href: string }) => (
  <>
    <p className="lineup__h">{s.steps}</p>
    <ol className="lineup__steps" role="list">
      {steps.map(({ n, label, zone }, i) => (
        <li key={n} style={{ '--i': i } as CSSProperties}>
          <a className="lineup__step" href={`${href}#paso-${n}`}>
            <span className="lineup__n">{n}</span>
            <span>
              <b>{label}</b>
              {zone && <small>{zone}</small>}
            </span>
          </a>
        </li>
      ))}
    </ol>
    {zones.length > 1 && (
      <p className="lineup__zones">
        {zones.map((zone) => (
          <span key={zone}>{zone}</span>
        ))}
      </p>
    )}
  </>
)

const Souls = ({ souls }: Extract<LineupSheet, { kind: 'souls' }>) => (
  <>
    <p className="lineup__h">{s.souls}</p>
    <ul className="lineup__souls" role="list">
      {souls.map(({ id, name, image }, i) => (
        <li key={id} className="lineup__soul" style={{ '--i': i } as CSSProperties}>
          <Picture image={image} alt="" sizes="4.4rem" />
          <b>{name}</b>
        </li>
      ))}
    </ul>
  </>
)

const Sheet = ({ sheet, href }: { sheet: LineupSheet; href: string }) =>
  sheet.kind === 'road' ? (
    <Road {...sheet} />
  ) : sheet.kind === 'steps' ? (
    <Steps {...sheet} href={href} />
  ) : (
    <Souls {...sheet} />
  )

/**
 * Las checklists como un reparto (docs/agents/design/home.md): cada una la presenta el personaje que
 * sale en ella, en su sitio del juego, y al elegirlo se abre su hoja, con lo que hay publicado.
 * El reparto es fijo (cast.ts); la que no está publicada no sale. El título y la entradilla son
 * de «Portada e índices».
 */
export function Lineup({
  sheets,
  texts = indexTextDefaults.home.checklists,
}: {
  sheets: Sheets
  texts?: IndexTexts['home']['checklists']
}) {
  const cast = LINEUP.flatMap((one) => {
    const sheet = sheets[one.slug]
    return sheet ? [{ ...one, sheet, copy: s.cast[one.slug] }] : []
  })
  if (!cast.length) return null
  return (
    <section className="home-sec lineup" aria-labelledby="h-cl" data-home="lineup">
      <div className="home-wrap">
        <h2 id="h-cl" className="home-h2 rv">
          {texts.title}
        </h2>
        <p className="home-lead rv">{texts.lead}</p>
      </div>
      <div className="lineup__stage">
        <div className="lineup__places" aria-hidden="true">
          {cast.map(({ slug, place }, i) => (
            <span
              key={slug}
              className={i ? 'lineup__place' : 'lineup__place is-on'}
              style={{ '--i': i } as CSSProperties}
            >
              <span>
                <SceneImg art={landscape(place)} sizes="(min-width: 64rem) 60vw, 150vw" />
              </span>
            </span>
          ))}
        </div>
        <div className="lineup__cast" role="tablist" aria-labelledby="h-cl">
          {cast.map(({ slug, who, copy }, i) => (
            <button
              key={slug}
              type="button"
              role="tab"
              id={`cl-${slug}`}
              aria-controls={`clp-${slug}`}
              aria-selected={!i}
              tabIndex={i ? -1 : 0}
              className="lineup__who"
              style={{ '--i': i } as CSSProperties}
            >
              <span className="lineup__fig">
                <SceneImg art={npc(who)} className={who === 'ganymed' ? 'is-short' : undefined} />
              </span>
              <b>{copy.name}</b>
            </button>
          ))}
        </div>
      </div>
      <div className="home-wrap">
        {cast.map(({ slug, copy, sheet, ...one }, i) => (
          <div
            key={slug}
            className="lineup__sheet"
            role="tabpanel"
            id={`clp-${slug}`}
            aria-labelledby={`cl-${slug}`}
            data-on={i ? undefined : ''}
          >
            <div className="lineup__txt">
              {'egg' in one && (
                <StaticImg
                  src={`/img/game/dofus/${one.egg}.webp`}
                  width={128}
                  height={128}
                  loading="lazy"
                />
              )}
              <h3>{copy.name}</h3>
              <p>{copy.text}</p>
              <p>{copy.who}</p>
              <a className="home-btn" href={`/${slug}`}>
                {s.open}
              </a>
            </div>
            <div className="lineup__body">
              <Sheet sheet={sheet} href={`/${slug}`} />
            </div>
          </div>
        ))}
        <GoLink className="lineup__all" href="/checklists">
          {s.all}
        </GoLink>
      </div>
    </section>
  )
}
