import type { ReactNode } from 'react'

/**
 * El aviso de una sección. El contenedor está siempre en el DOM: un `aria-live` que aparece
 * ya con texto no siempre se anuncia. El error usa `role="alert"`; el éxito, `status`.
 */
export function Feedback({
  id,
  kind,
  children,
}: {
  id?: string
  kind: 'ok' | 'error' | null
  children?: ReactNode
}) {
  return (
    <div
      id={id}
      role={kind === 'error' ? 'alert' : 'status'}
      aria-live={kind === 'error' ? 'assertive' : 'polite'}
    >
      {kind && children ? (
        <p className={kind === 'error' ? 'mb-alert' : 'mb-note mb-note--ok'}>{children}</p>
      ) : null}
    </div>
  )
}
