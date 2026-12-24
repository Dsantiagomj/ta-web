import type { ComponentPropsWithoutRef, ReactNode } from 'react'

import { cx } from './cx'

/**
 * Casilla nativa con el estilo de DESIGN.md. Con `label`, dentro de su etiqueta; sin ella, la
 * casilla sola, para una fila que ya la nombra (aria-label) o una etiqueta con otra forma.
 */
export function Checkbox({
  label,
  className,
  ...props
}: { label?: ReactNode } & Omit<ComponentPropsWithoutRef<'input'>, 'type'>) {
  const box = <input type="checkbox" className={cx('checkbox', className)} {...props} />
  if (label === undefined) return box
  return (
    <label className="hit-target relative inline-flex min-h-10 cursor-pointer items-center gap-2.5 text-sm text-ink has-checked:text-muted">
      {box}
      {label}
    </label>
  )
}
