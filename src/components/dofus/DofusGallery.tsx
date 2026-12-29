import type { CSSProperties } from 'react'

import type { IndexDofus, SoonDofus } from '@/lib/dofus-guides/index-view'
import { dofusIndexStrings as s } from '@/lib/dofus-guides/strings'

import './dofus-index.css'

/** Una columna en el móvil, dos desde 44rem y tres desde 80rem. */
const SIZES = '(min-width: 80rem) 31vw, (min-width: 44rem) 48vw, 94vw'

/**
 * Todos los Dofus con guía, cada uno en su lugar del juego con el huevo asomado. La isla
 * (DofusExplorer) esconde los que no pasan la búsqueda y la de Premium añade cuánto llevas.
 */
export function DofusGallery({ dofus }: { dofus: IndexDofus[] }) {
  return (
    <ul className="dgal__list" role="list" data-dofus-list="">
      {dofus.map((one) => (
        <li
          key={one.slug}
          className="dgal__cell"
          data-search={one.search}
          data-tag={one.tag}
          data-q={one.questRows}
          style={(one.color ? { '--egg': one.color } : undefined) as CSSProperties | undefined}
        >
          <a href={one.href}>
            <span className="dgal__place" aria-hidden="true">
              {one.place && (
                // eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en AVIF
                <img
                  src={one.place.src}
                  srcSet={one.place.srcSet}
                  sizes={SIZES}
                  width={1600}
                  height={795}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              )}
            </span>
            <span className="dgal__egg" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element -- huevo ya convertido */}
              <img
                src={one.place?.egg ?? one.egg}
                width={512}
                height={512}
                alt=""
                loading="lazy"
                decoding="async"
              />
            </span>
            <span className="dgal__txt">
              <span className="dgal__n">{one.name}</span>
              <span className="dgal__m">{one.work}</span>
              {one.level && <span className="dgal__m">{one.level}</span>}
              {one.tagLabel && <span className="dgal__tag">{one.tagLabel}</span>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/** Los que aún no tienen guía, con su checklist si ya está. */
export function DofusSoon({ dofus }: { dofus: SoonDofus[] }) {
  if (dofus.length === 0) return null
  return (
    <section className="dsoon" aria-labelledby="dofus-en-camino">
      <h3 id="dofus-en-camino" className="dsoon__h">
        {s.soon}
      </h3>
      <p className="dsoon__lead">{s.soonLead}</p>
      <ul className="dsoon__list" role="list" data-dofus-list="">
        {dofus.map((one) => (
          <li key={one.slug} data-search={one.search} data-tag={one.tag}>
            {one.egg && (
              // eslint-disable-next-line @next/next/no-img-element -- huevo ya convertido
              <img src={one.egg} width={128} height={128} alt="" loading="lazy" />
            )}
            <span>{one.name}</span>
            {one.checklist && (
              <a href={one.checklist} aria-label={`${s.checklist}: ${one.name}`}>
                {s.checklist}
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
