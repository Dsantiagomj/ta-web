import type { ComponentProps } from 'react'

import { ArrowIcon } from '@/components/site/icons'
import { cx } from '@/components/ui/cx'

/** Un camino secundario: texto con flecha, sin caja. */
export function GoLink({ className, children, ...props }: ComponentProps<'a'>) {
  return (
    <a className={cx('go', className)} {...props}>
      {children}
      <ArrowIcon className="go__arrow" />
    </a>
  )
}
