import { useId, type ReactNode } from 'react'

import './game.css'
import { TORRE_CUTOUT } from './game-icons'
import { gameStrings } from './strings'

/**
 * Las recomendaciones de Torre (DESIGN.md, Torre's tips): Torre recortado se asoma por encima
 * de su bocadillo, con el título a su lado. Es el aviso de tipo «tip» en las guías.
 */
export function TorreTips({
  children,
  headingLevel = 3,
}: {
  children: ReactNode
  headingLevel?: 2 | 3 | 4
}) {
  const id = useId()
  const Heading = `h${headingLevel}` as const
  return (
    <aside className="torre" aria-labelledby={id}>
      <span className="torre__face">
        {/* eslint-disable-next-line @next/next/no-img-element -- archivo estático ya en WebP */}
        <img
          src={TORRE_CUTOUT.src}
          width={TORRE_CUTOUT.size}
          height={TORRE_CUTOUT.size}
          alt=""
          loading="lazy"
          decoding="async"
        />
      </span>
      <Heading id={id}>{gameStrings.torre.title}</Heading>
      <div className="torre__box">
        <div className="torre__body">{children}</div>
      </div>
    </aside>
  )
}
