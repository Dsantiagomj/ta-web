import type { ElementType, HTMLAttributes, ReactNode } from 'react'

import { cx } from './cx'

/**
 * El aspecto de una tarjeta (card.css; DESIGN.md, Components: Card):
 * - `panel`: la caja en surface con su línea. La que usan la cuenta, /premium y los avisos.
 * - `link`: una fila que lleva a otra página y se realza al pasar (siguiente misión, checklist).
 * - `tile`: la de un índice, centrada y con el borde de 2px de su color (Dofus, metalogros).
 * - `poster`: el cartel de una checklist, que pinta su propio marco.
 * - `row`: la fila con un huevo y su nombre del menú de la cabecera.
 * - `bare`: sin caja, solo el enlace o el hueco apagado (los huevos del menú).
 */
export type CardVariant = 'panel' | 'link' | 'tile' | 'poster' | 'row' | 'bare'

const LOOK: Record<CardVariant, string | undefined> = {
  panel: 'card',
  link: 'card card--link',
  tile: 'card card--tile',
  poster: 'card card--poster',
  row: 'card card--row',
  bare: undefined,
}

export interface CardProps extends HTMLAttributes<HTMLElement> {
  variant?: CardVariant
  /** Con ella, la tarjeta entera es un único enlace (nunca un enlace dentro de otro). */
  href?: string
  /** Lo que aún no tiene página: se ve apagado, sin enlace, y se dice con `aria-disabled`. */
  off?: boolean
  /** Se inclina hacia el ratón cuando una isla llama a `startTilt` (tilt.ts). */
  tilt?: boolean
  /** El elemento cuando no es un enlace; por defecto, un `div`. */
  as?: ElementType
  /** El `type` cuando es un botón (`as="button"`). */
  type?: 'button'
  children: ReactNode
}

/** La tarjeta del sitio: el elemento que toca (enlace, apagada o caja) con el aspecto elegido. */
export function Card({
  variant = 'panel',
  href,
  off = false,
  tilt = false,
  as = 'div',
  type,
  className,
  children,
  ...rest
}: CardProps) {
  const Tag = href && !off ? 'a' : as
  return (
    <Tag
      type={type}
      className={
        cx(LOOK[variant], off && variant !== 'bare' && 'card--off', className) || undefined
      }
      href={Tag === 'a' ? href : undefined}
      aria-disabled={off || undefined}
      {...rest}
      data-tilt={tilt ? '' : undefined}
    >
      {children}
    </Tag>
  )
}

/** El brillo que sigue al ratón en una tarjeta que se inclina; el color, en `--card-glow`. */
export function CardFoil({ className }: { className?: string }) {
  return <span className={cx('card__foil', className)} aria-hidden="true" />
}
