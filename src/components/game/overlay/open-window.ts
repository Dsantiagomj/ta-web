// La ventana de «Encima del juego»: Document Picture-in-Picture donde existe (Chrome y Edge
// de escritorio), que se queda encima de todo, también del juego; si no, una ventana aparte
// normal, que no se queda encima (la ventana lo dice).

import { takeGrown } from './big-window'

/** Pequeña: cabe en una esquina del juego sin taparlo (L124, «el overlay debe ser mas pequeño»). */
export const OVERLAY_SIZE = { width: 320, height: 440 }

export type OverlayKind = 'pip' | 'popup'

export interface OpenedOverlay {
  win: Window
  kind: OverlayKind
}

interface DocumentPictureInPicture {
  requestWindow(options: {
    width: number
    height: number
    preferInitialWindowPlacement?: boolean
  }): Promise<Window>
}

type Host = Window & { documentPictureInPicture?: DocumentPictureInPicture }

/** Abre la ventana, o null si el navegador la bloquea. */
export async function openOverlayWindow(host: Host): Promise<OpenedOverlay | null> {
  const pip = host.documentPictureInPicture
  if (pip) {
    // Cerrada agrandada (con una captura grande): a su tamaño, no al que recuerda el navegador.
    const options = takeGrown(host)
      ? { ...OVERLAY_SIZE, preferInitialWindowPlacement: true }
      : OVERLAY_SIZE
    try {
      return { win: await pip.requestWindow(options), kind: 'pip' }
    } catch {
      // Sin el gesto del usuario o con la función apagada: la ventana aparte.
    }
  }
  const { width, height } = OVERLAY_SIZE
  const win = host.open('', 'ta-encima', `popup,width=${width},height=${height}`)
  if (!win) return null
  // Una ventana con nombre que ya estaba abierta conserva su documento: se vacía.
  win.document.open()
  win.document.write(
    '<!doctype html><html lang="es"><head><meta charset="utf-8"></head><body></body></html>',
  )
  win.document.close()
  return { win, kind: 'popup' }
}

/** Lo que la ventana copia de la página: el tema, el modo y la clase de las fuentes. */
export function copyLook(from: Document, to: Document) {
  const source = from.documentElement
  const target = to.documentElement
  target.className = `${source.className} ov-doc`.trim()
  target.lang = source.lang || 'es'
  for (const key of ['theme', 'mode'] as const) {
    if (source.dataset[key] === undefined) delete target.dataset[key]
    else target.dataset[key] = source.dataset[key]
  }
  target.style.colorScheme = source.style.colorScheme
}

/**
 * Viste la ventana como la página: las mismas hojas de estilo (con las fuentes y los temas) y
 * el mismo aspecto, y el título de la guía.
 */
export function dressWindow(from: Document, to: Document, title: string) {
  copyLook(from, to)
  to.title = title
  for (const node of from.querySelectorAll<HTMLLinkElement | HTMLStyleElement>(
    'link[rel="stylesheet"], style',
  )) {
    if (node.tagName === 'LINK') {
      const link = to.createElement('link')
      link.rel = 'stylesheet'
      link.href = (node as HTMLLinkElement).href
      to.head.append(link)
    } else {
      const style = to.createElement('style')
      style.textContent = node.textContent
      to.head.append(style)
    }
  }
}
