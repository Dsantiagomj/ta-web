import type { ReactNode } from 'react'

import { cx } from './cx'
import { skeletonStrings as s } from './skeleton-strings'

/**
 * Un bloque del esqueleto (DESIGN.md, Components: Skeleton): la forma de lo que va a llegar, en
 * `--color-raised`, latiendo en opacidad. El tamaño lo da quien lo usa, con clases.
 */
export function Bone({ className }: { className?: string }) {
  return <span className={cx('skel', className)} aria-hidden="true" />
}

/**
 * El esqueleto de una página que carga, para los `loading.tsx`: anuncia «Cargando…» una vez y
 * entra con un fundido tras una pausa breve, así una respuesta rápida no lo llega a enseñar.
 * Sin JavaScript: es HTML del servidor que Next cambia por la página cuando llega.
 */
export function Skeleton({
  as: Tag = 'div',
  id,
  className,
  children,
  ...rest
}: {
  as?: 'div' | 'main'
  id?: string
  className?: string
  children: ReactNode
} & Record<`data-${string}`, string>) {
  return (
    <Tag id={id} className={cx('skel-page', className)} aria-busy="true" {...rest}>
      <p className="sr-only" role="status">
        {s.loading}
      </p>
      {children}
    </Tag>
  )
}
