import type { ReactNode } from 'react'

import { StaticImg } from '@/components/site/StaticImg'
import { dots } from '@/lib/text/dots'

import type { Soul, TradeSoul } from './types'
import type { Souls } from './souls'
import { tradeStrings as s } from './strings'

// Las piezas pequeñas que comparten las listas, el formulario y un cambio abierto.

/** El dibujo del alma, su monstruo; adorna: el nombre va al lado. */
export const SoulArt = ({ soul, size }: { soul: Soul; size?: 'xs' }) => (
  <span className={size ? `it-art it-art--${size}` : 'it-art'} aria-hidden="true">
    {soul.image && <StaticImg src={soul.image} width={64} height={64} loading="lazy" />}
  </span>
)

/** «Cráneo de Cristal · Nv. 50». */
export const placeText = ({ place, level }: Soul): string =>
  dots([place, level !== null && s.level(level)])

const SHOWN = 5

/** Un lado de un cambio, o lo que encaja, en pequeño: hasta cinco dibujos y cuántas más. */
export function SideThumbs({
  label,
  side,
  souls,
}: {
  label: string
  side: TradeSoul[]
  souls: Souls
}) {
  if (side.length === 0) return null
  const more = side.length - SHOWN
  return (
    <span className="it-side">
      <span className="it-side__l">{label}</span>
      <span className="it-th" aria-hidden="true">
        {side.slice(0, SHOWN).map(({ monsterId, quantity }) => (
          <span key={monsterId} className="it-thumb">
            <SoulArt soul={souls.get(monsterId)} size="xs" />
            {quantity > 1 && <i>{quantity}</i>}
          </span>
        ))}
        {more > 0 && <b>+{more}</b>}
      </span>
      <span className="sr-only">
        :{' '}
        {side
          .map(({ monsterId, quantity }) =>
            [souls.get(monsterId).name, quantity > 1 && quantity].filter(Boolean).join(', '),
          )
          .join('; ')}
      </span>
    </span>
  )
}

/** «−», el número y «+». En un extremo el botón se apaga sin perder el foco. */
export function Stepper({
  label,
  less,
  more,
  value,
  min,
  max,
  onChange,
}: {
  label: string
  less: string
  more: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}) {
  const button = (by: 1 | -1, name: string, glyph: string) => {
    const off = by < 0 ? value <= min : value >= max
    return (
      <button
        type="button"
        aria-label={name}
        aria-disabled={off}
        onClick={() => !off && onChange(value + by)}
      >
        {glyph}
      </button>
    )
  }
  return (
    <div className="tb-step" role="group" aria-label={label}>
      {button(-1, less, '−')}
      <output aria-live="polite">{value}</output>
      {button(1, more, '+')}
    </div>
  )
}

export const Loading = ({ children }: { children: ReactNode }) => (
  <p className="tb-quiet tb-wait" role="status">
    {children}
  </p>
)

export const Failed = ({ text = s.failed, onRetry }: { text?: string; onRetry: () => void }) => (
  <div className="empty empty--act tb-empty" role="alert">
    <p>
      <b>{text}</b>
    </p>
    <button type="button" className="tb-btn" onClick={onRetry}>
      {s.retry}
    </button>
  </div>
)
