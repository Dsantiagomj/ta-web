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

/**
 * Pone un texto en el portapapeles y devuelve si pudo, sin decirlo: para quien pide el aviso
 * aparte. Los demás usan `copyText`.
 */
export async function writeClipboard(
  text: string | Promise<string>,
  win: Window = window,
): Promise<boolean> {
  try {
    await write(win.navigator.clipboard, text)
    return true
  } catch {
    // Sin portapapeles o sin permiso.
    return false
  }
}
