import { showToast } from './toast'

interface CopyOptions {
  /** Lo que dice el aviso si copió y si el navegador no dejó; sin él, no hay aviso. */
  copied?: string
  failed?: string
  /** La ventana del clic, cuando no es la de la página («Encima del juego»). */
  win?: Window
}

function write(clipboard: Clipboard, text: string | Promise<string>): Promise<void> {
  if (typeof text === 'string') return clipboard.writeText(text)
  // Safari solo deja escribir dentro del clic: se le da ya la promesa del texto. Un navegador sin
  // `ClipboardItem` escribe cuando el texto está.
  if (typeof ClipboardItem === 'undefined' || typeof clipboard.write !== 'function') {
    return text.then((value) => clipboard.writeText(value))
  }
  const blob = text.then((value) => new Blob([value], { type: 'text/plain' }))
  return clipboard.write([new ClipboardItem({ 'text/plain': blob })])
}

/** Copia un texto al portapapeles, lo dice en un aviso y devuelve si pudo. */
export async function copyText(
  text: string | Promise<string>,
  { copied, failed, win = window }: CopyOptions = {},
): Promise<boolean> {
  let ok = true
  try {
    await write(win.navigator.clipboard, text)
  } catch {
    // Sin portapapeles o sin permiso.
    ok = false
  }
  const message = ok ? copied : failed
  if (message) showToast(message, { doc: win.document })
  return ok
}
