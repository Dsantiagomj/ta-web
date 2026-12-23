'use client'

import { useEffect } from 'react'

/** Con JavaScript, la página de un paso suelto lleva a la checklist con ese paso abierto. */
export function StepPageRedirect({ to }: { to: string }) {
  // Sincroniza con el navegador (location): sustituye esta página en el historial.
  useEffect(() => location.replace(to), [to])
  return null
}
