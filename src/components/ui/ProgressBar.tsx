import type { ComponentPropsWithoutRef, CSSProperties } from 'react'

import { cx } from './cx'
import { uiStrings } from './strings'

interface Progress {
  value: number
  max: number
  label: string
}

const ratioOf = ({ value, max }: Progress) => (max > 0 ? Math.min(Math.max(value / max, 0), 1) : 0)

/**
 * La barra sola. Lleva la proporción en --ratio y el CSS llena su relleno, que la hereda, con
 * transform, nunca con width. Una isla que la mueva cambia su `aria-valuenow` y su --ratio.
 */
export function ProgressTrack({
  value,
  max,
  label,
  className,
  ...props
}: Progress & Omit<ComponentPropsWithoutRef<'div'>, 'children' | 'style'>) {
  return (
    <div
      className={cx('progress', className)}
      {...props}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(Math.max(value, 0), max)}
      style={{ '--ratio': ratioOf({ value, max, label }) } as CSSProperties}
    >
      <span className="progress__fill" />
    </div>
  )
}

/** Barra de progreso fija (la pinta el servidor), con el porcentaje al lado. */
export function ProgressBar(props: Progress) {
  return (
    <div className="flex items-center gap-3">
      <ProgressTrack {...props} />
      <span className="font-accent text-figure text-accent-2 tabular-nums" aria-hidden="true">
        {uiStrings.percent(Math.round(ratioOf(props) * 100))}
      </span>
    </div>
  )
}
