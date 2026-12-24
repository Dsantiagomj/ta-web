'use client'

import { useEffect, useRef, type ReactNode } from 'react'

import { cx } from './cx'

/**
 * El diálogo de la web (DESIGN.md, Components, Dialog): un `<dialog>` nativo abierto con
 * `showModal()`. El navegador da el foco atrapado, la página de detrás inerte, Escape y devolver
 * el foco a quien lo abrió; ui.css (`dlg`), la caja, el velo y el movimiento. `open` manda: el
 * componente abre o cierra el elemento para que coincida, y `onClose` avisa de que se cerró.
 * Mientras `busy` (hay una petición en vuelo) ni Escape ni el clic fuera lo cierran; con
 * `keepOutside`, el clic fuera nunca. Al abrir, el foco cae en el primer control de dentro: ponlo
 * el primero si no es el destructivo. `nested`: dentro de otro panel que escucha sus clics y su
 * Escape, los de este no le llegan.
 */
export function Dialog({
  open,
  onClose,
  titleId,
  busy = false,
  keepOutside = false,
  nested = false,
  className,
  children,
}: {
  open: boolean
  onClose: () => void
  titleId: string
  busy?: boolean
  keepOutside?: boolean
  nested?: boolean
  className?: string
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
      className={cx('dlg', className)}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (busy) event.preventDefault()
      }}
      onClose={(event) => {
        // Chrome cierra al segundo Escape aunque el primero se frenara: con algo a medias, vuelve.
        if (open && busy) event.currentTarget.showModal()
        else onClose()
      }}
      onKeyDown={(event) => {
        if (nested && event.key === 'Escape') event.stopPropagation()
      }}
      onClick={(event) => {
        if (nested) event.stopPropagation()
        // Un clic en el propio <dialog> (no en su contenido) es un clic en el velo.
        if (event.target === event.currentTarget && !busy && !keepOutside) {
          event.currentTarget.close()
        }
      }}
    >
      {children}
    </dialog>
  )
}
