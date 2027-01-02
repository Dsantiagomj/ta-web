import type { CSSProperties, ReactNode } from 'react'

import type { SceneArt } from '@/components/home/scene-art'
import { SceneImg } from '@/components/home/SceneImg'
import { ChevronIcon } from '@/components/ui/ChevronIcon'
import { cx } from '@/components/ui/cx'

/**
 * Una franja del menú del móvil: un sitio del juego con su nombre que se abre ahí mismo
 * (scenes-ui.ts) o, sin nada dentro, un enlace a su página.
 */
export function Strip({
  at,
  id,
  label,
  place,
  phone,
  who,
  href,
  children,
}: {
  at: number
  /** El de lo que abre. */
  id: string
  label: ReactNode
  place: SceneArt
  /** El sitio en un teléfono, si no es el mismo dibujo. */
  phone?: SceneArt
  /** Quién o qué sale en ella. */
  who: ReactNode
  href?: string
  children?: ReactNode
}) {
  const face = (
    <>
      <picture>
        {phone && <source media="(max-width: 30rem)" srcSet={phone.src} />}
        <SceneImg
          art={place}
          sizes="100vw"
          className={cx('strip__land', phone && 'strip__land--phone')}
        />
      </picture>
      {who}
      <b>{label}</b>
    </>
  )
  return (
    <li className="strip" style={{ '--i': at } as CSSProperties}>
      {children ? (
        <>
          <button type="button" className="strip__b" aria-expanded="false" aria-controls={id}>
            {face}
            <ChevronIcon />
          </button>
          <div className="strip__p" id={id} hidden>
            <div className="strip__in">{children}</div>
          </div>
        </>
      ) : (
        <a className="strip__b" href={href}>
          {face}
        </a>
      )}
    </li>
  )
}
