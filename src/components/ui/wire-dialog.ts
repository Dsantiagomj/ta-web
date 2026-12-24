/** Lo que tarda un diálogo en salir (--duration-base): quien lo quita de la página lo espera. */
export const DIALOG_EXIT_MS = 240

/**
 * Un <dialog className="dlg"> que pinta el servidor: un clic fuera y sus botones
 * `data-dlg-close` lo cierran. Escape, el foco atrapado y devolverlo los pone el navegador; la
 * entrada y la salida, ui.css. Devuelve cómo soltarlo. En React, `Dialog`.
 */
export function wireDialog(dialog: HTMLDialogElement): () => void {
  const onClick = ({ target }: MouseEvent) => {
    // Un clic en el propio <dialog>, que no tiene hueco alrededor de su contenido, es en el velo.
    if (target === dialog || (target instanceof Element && target.closest('[data-dlg-close]')))
      dialog.close()
  }
  dialog.addEventListener('click', onClick)
  return () => dialog.removeEventListener('click', onClick)
}
