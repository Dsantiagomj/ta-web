import type { ComponentPropsWithoutRef, ReactNode } from 'react'

import { ChevronIcon } from './ChevronIcon'
import { cx } from './cx'

/**
 * Un plegable: un <details> nativo con su chevron, que se abre y se cierra deslizando su altura
 * (ui.css, `fold`). `summary` es lo que se pulsa; el chevron va al final de esa línea, o delante
 * con `chevron="start"`.
 */
export function Disclosure({
  summary,
  chevron = 'end',
  className,
  summaryClassName,
  children,
  ...props
}: {
  summary: ReactNode
  chevron?: 'start' | 'end'
  summaryClassName?: string
} & Omit<ComponentPropsWithoutRef<'details'>, 'summary'>) {
  return (
    <details className={cx('fold', className)} {...props}>
      <summary className={cx('fold__s', summaryClassName)}>
        {chevron === 'start' && <ChevronIcon className="fold__c" />}
        {summary}
        {chevron === 'end' && <ChevronIcon className="fold__c" />}
      </summary>
      {children}
    </details>
  )
}
