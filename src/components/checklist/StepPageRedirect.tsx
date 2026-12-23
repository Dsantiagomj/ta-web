'use client'

import { useEffect } from 'react'

/**
 * Con JavaScript, la página de un paso suelto lleva a la checklist con ese paso abierto, y
 * la de Objetos a su pestaña. Solo si la isla que los abre allí (checklist-ui.ts) se pudo
 * descargar: sin ella, se leen aquí.
 */
export function StepPageRedirect({ to }: { to: string }) {
  // Sincroniza con la red y el navegador (location): sustituye esta página en el historial.
  useEffect(() => {
    let left = false
    import('./checklist-ui').then(
      () => {
        if (!left) location.replace(to)
      },
      (error: unknown) => console.error(error),
    )
    return () => {
      left = true
    }
  }, [to])
  return null
}
