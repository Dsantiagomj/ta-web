'use client'

import type { ReactNode } from 'react'

/**
 * Copia dentro del clic, y el aviso llega después con su archivo. Sin `copyText`, que trae los dos:
 * aquí el texto ya está y la página va justa de JavaScript.
 */
async function copy(text: string): Promise<void> {
  const written = navigator.clipboard?.writeText(text).then(
    () => true,
    () => false,
  )
  const { sayCopied } = await import('./say-copied')
  sayCopied(text, (await written) ?? false)
}

/** Copia un texto al pulsarlo: el /travel del santuario o el nombre del objeto de la ofrenda. */
export const CopyButton = ({
  text,
  label,
  className,
  children,
}: {
  text: string
  label: string
  className: string
  children: ReactNode
}) => (
  <button type="button" className={className} aria-label={label} onClick={() => void copy(text)}>
    {children}
  </button>
)
