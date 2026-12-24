import type { ComponentPropsWithoutRef, ReactNode } from 'react'

import { cx } from './cx'

/**
 * Lo que se lee donde no hay nada que enseñar: qué pasa (`title`), qué hacer y, si cabe, un botón
 * (`action`). `boxed` le pone el borde discontinuo, para cuando ocupa el sitio de una sección
 * entera. Vacío y `hidden`, lo rellena una isla.
 */
export function EmptyState({
  title,
  action,
  boxed = false,
  className,
  children,
  ...props
}: {
  title?: ReactNode
  action?: ReactNode
  boxed?: boolean
} & Omit<ComponentPropsWithoutRef<'div'> & ComponentPropsWithoutRef<'p'>, 'title'>) {
  const shared = { 'data-boxed': boxed ? '' : undefined, ...props }
  const text = (
    <>
      {title && <b>{title}</b>}
      {title && children && ' '}
      {children}
    </>
  )
  if (!action) {
    return (
      <p className={cx('empty', className)} {...shared}>
        {text}
      </p>
    )
  }
  return (
    <div className={cx('empty empty--act', className)} {...shared}>
      <p>{text}</p>
      {action}
    </div>
  )
}
