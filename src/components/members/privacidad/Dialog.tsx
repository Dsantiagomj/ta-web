'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * Un `<dialog>` nativo abierto con `showModal()` (DESIGN.md, Components, Dialog): el navegador
 * da el foco atrapado, la página de detrás inerte, Escape y devolver el foco a quien lo abrió.
 * `open` manda: el componente abre o cierra el elemento para que coincida. Mientras `busy`,
 * Escape y el clic fuera no lo cierran (hay una petición en vuelo). Al abrir, el foco cae en el
 * primer control de dentro (el navegador lo decide): ponlo el primero si no es el destructivo.
 */
export function Dialog({
  open,
  onClose,
  titleId,
  busy = false,
  children,
}: {
  open: boolean
  onClose: () => void
  titleId: string
  busy?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)

  // Sincroniza el elemento del navegador con la prop: showModal/close no tienen equivalente
  // declarativo.
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      className="mb-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (busy) event.preventDefault()
      }}
      onClose={onClose}
      onClick={(event) => {
        // Un clic en el propio <dialog> (no en su contenido) es un clic en el fondo.
        if (event.target === event.currentTarget && !busy) event.currentTarget.close()
      }}
    >
      {children}
    </dialog>
  )
}
