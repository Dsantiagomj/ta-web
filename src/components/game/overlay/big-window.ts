import type { OverlayKind } from './open-window'

// La captura grande agranda la ventana de «Encima del juego», que es pequeña, para que se vea
// bien, y al cerrarla la devuelve como estaba. Picture-in-Picture solo deja cambiar el tamaño
// con un gesto del usuario (un clic o una tecla, pero no Escape); la ventana aparte también deja
// moverla. Si el navegador no deja agrandarla, la captura se ve dentro de la ventana como está.

/** Hasta dónde crece: la proporción de la pantalla y un tope en píxeles. */
export const BIG_LIMIT = { share: 0.7, width: 1280, height: 860 }

/** El relleno del visor (.ov__big, 0.5rem por lado). */
const VIEWER_PADDING = 16

/** La de una captura del juego, para cuando la miniatura aún no tiene medidas. */
const FALLBACK_RATIO = 16 / 9

/** Dónde estaba la ventana y cuánto medía, para devolverla. */
export interface WindowBox {
  width: number
  height: number
  left: number
  top: number
}

type ScreenArea = { width: number; height: number }

/** El contenido de la ventana con la captura: a su proporción, dentro de los límites. */
export function bigSize(ratio: number, screen: ScreenArea) {
  const r = Number.isFinite(ratio) && ratio > 0 ? ratio : FALLBACK_RATIO
  const maxWidth = Math.min(BIG_LIMIT.width, Math.floor(screen.width * BIG_LIMIT.share))
  const maxHeight = Math.min(BIG_LIMIT.height, Math.floor(screen.height * BIG_LIMIT.share))
  const width = Math.floor(Math.min(maxWidth - VIEWER_PADDING, (maxHeight - VIEWER_PADDING) * r))
  return { width: width + VIEWER_PADDING, height: Math.floor(width / r) + VIEWER_PADDING }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

/**
 * Agranda la ventana para la captura. Devuelve cómo estaba, para `restoreWindow`, o null si
 * no cambió (el navegador no deja, o ya era así de grande).
 */
export function growWindow(win: Window, kind: OverlayKind, ratio: number): WindowBox | null {
  try {
    const before = {
      width: win.outerWidth,
      height: win.outerHeight,
      left: win.screenX,
      top: win.screenY,
    }
    const screen = win.screen as Screen & { availLeft?: number; availTop?: number }
    const inner = bigSize(ratio, { width: screen.availWidth, height: screen.availHeight })
    // El marco de la ventana (la barra del título) va aparte del contenido.
    const width = Math.max(before.width, inner.width + before.width - win.innerWidth)
    const height = Math.max(before.height, inner.height + before.height - win.innerHeight)
    if (width === before.width && height === before.height) return null
    if (kind === 'popup') {
      // Que quepa en la pantalla: crece hacia donde hay sitio.
      const left = screen.availLeft ?? 0
      const top = screen.availTop ?? 0
      win.moveTo(
        clamp(before.left, left, left + screen.availWidth - width),
        clamp(before.top, top, top + screen.availHeight - height),
      )
    }
    win.resizeTo(width, height)
    return before
  } catch {
    return null
  }
}

/**
 * Devuelve la ventana al tamaño (y, si es aparte, al sitio) que tenía. Dice si pudo: sin gesto
 * (Escape no lo es) Picture-in-Picture no deja, y hay que volver a intentarlo con el siguiente.
 */
export function restoreWindow(win: Window, kind: OverlayKind, box: WindowBox): boolean {
  try {
    win.resizeTo(box.width, box.height)
    if (kind === 'popup') win.moveTo(box.left, box.top)
    return true
  } catch {
    // La ventana se cerró o el navegador no deja: se queda como está.
    return false
  }
}

// Chrome recuerda el tamaño de la ventana de Picture-in-Picture al cerrarla. Si se cierra
// agrandada, la siguiente se abriría a tamaño de captura encima del juego: esta marca hace
// que se abra a su tamaño de siempre.
const GROWN_KEY = 'ta-encima-agrandada'

/** Anota si la ventana de Picture-in-Picture está agrandada. */
export function markGrown(win: Window, grown: boolean) {
  try {
    if (grown) win.localStorage.setItem(GROWN_KEY, '1')
    else win.localStorage.removeItem(GROWN_KEY)
  } catch {
    // Sin almacenamiento: la siguiente se abre como el navegador la recuerde.
  }
}

/** Si la última ventana se cerró agrandada; quita la marca. */
export function takeGrown(host: Window): boolean {
  try {
    const grown = host.localStorage.getItem(GROWN_KEY) !== null
    host.localStorage.removeItem(GROWN_KEY)
    return grown
  } catch {
    return false
  }
}
