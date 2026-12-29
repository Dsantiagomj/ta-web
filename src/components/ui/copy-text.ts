import { writeClipboard } from './clipboard'
import { showToast } from './toast'

interface CopyOptions {
  /** Lo que dice el aviso si copió y si el navegador no dejó; sin él, no hay aviso. */
  copied?: string
  failed?: string
  /** La ventana del clic, cuando no es la de la página («Encima del juego»). */
  win?: Window
}

/** Copia un texto al portapapeles, lo dice en un aviso y devuelve si pudo. */
export async function copyText(
  text: string | Promise<string>,
  { copied, failed, win = window }: CopyOptions = {},
): Promise<boolean> {
  const ok = await writeClipboard(text, win)
  const message = ok ? copied : failed
  if (message) showToast(message, { doc: win.document })
  return ok
}
