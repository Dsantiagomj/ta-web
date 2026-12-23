import { OVERLAY_GROWN_KEY } from '@/lib/browser-storage/keys'
import { localStore, readText, removeKey } from '@/lib/browser-storage/storage'

import { overlayStrings as s } from './strings'

// La captura grande de «Encima del juego» se abre en su propia ventana, al lado de la pequeña.
// Antes la pequeña se agrandaba, pero Picture-in-Picture no deja moverla (moveTo no hace nada),
// Chrome la empuja dentro de la pantalla al crecer y al encogerse deja la esquina de arriba a la
// izquierda donde quedó: cada captura la movía. Y encogerla pide un gesto que Escape no es.
// Cerrar una ventana no pide gesto, así que Escape cierra esta, y la pequeña nunca se mueve.

/** Hasta dónde crece: la proporción de la pantalla y un tope en píxeles. */
export const BIG_LIMIT = { share: 0.7, width: 1280, height: 860 }

/** El relleno del visor (0.5rem por lado). */
const VIEWER_PADDING = 16

/** La de una captura del juego, para cuando la miniatura aún no tiene medidas. */
const FALLBACK_RATIO = 16 / 9

/** Entre la ventana pequeña y la de la captura. */
export const SHOT_GAP = 12

/** La barra de la ventana aparte (título y dirección; 67px en Chrome): va aparte del contenido. */
export const SHOT_FRAME = 68

/** El nombre de la ventana: otra captura se abre en la misma. */
export const SHOT_WINDOW = 'ta-captura'

type Size = { width: number; height: number }
export type ScreenBox = { left: number; top: number; width: number; height: number }

/** El contenido de la ventana con la captura: a su proporción, dentro de los límites. */
export function bigSize(ratio: number, screen: Size) {
  const r = Number.isFinite(ratio) && ratio > 0 ? ratio : FALLBACK_RATIO
  const maxWidth = Math.min(BIG_LIMIT.width, Math.floor(screen.width * BIG_LIMIT.share))
  const maxHeight = Math.min(BIG_LIMIT.height, Math.floor(screen.height * BIG_LIMIT.share))
  const width = Math.floor(Math.min(maxWidth - VIEWER_PADDING, (maxHeight - VIEWER_PADDING) * r))
  return { width: width + VIEWER_PADDING, height: Math.floor(width / r) + VIEWER_PADDING }
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

/**
 * Dónde va la ventana de la captura (`size`, ya con su barra): a la izquierda de la pequeña si
 * cabe, si no a su derecha, y si tampoco, centrada sobre ella. Abajo, a ras de la pequeña, y
 * siempre dentro de la pantalla.
 */
export function shotPlacement(overlay: ScreenBox, size: Size, screen: ScreenBox) {
  const screenRight = screen.left + screen.width
  const toLeft = overlay.left - SHOT_GAP - size.width
  const toRight = overlay.left + overlay.width + SHOT_GAP
  let left: number
  if (toLeft >= screen.left) left = toLeft
  else if (toRight + size.width <= screenRight) left = toRight
  else left = overlay.left + Math.round((overlay.width - size.width) / 2)
  return {
    left: clamp(left, screen.left, screenRight - size.width),
    top: clamp(
      overlay.top + overlay.height - size.height,
      screen.top,
      screen.top + screen.height - size.height,
    ),
  }
}

const SHOT_STYLE = `
html, body { height: 100%; margin: 0; background: #0b0b0b; }
button { all: unset; box-sizing: border-box; display: grid; place-items: center;
  width: 100%; height: 100%; padding: 0.5rem; cursor: zoom-out; }
img { width: 100%; height: 100%; object-fit: contain; border-radius: 0.375rem; }
p { position: fixed; right: 0.75rem; bottom: 0.75rem; margin: 0; padding: 0.25rem 0.625rem;
  border-radius: 999px; background: rgb(0 0 0 / 0.7); color: #eee;
  font: 600 0.75rem / 1.3 system-ui, sans-serif; pointer-events: none; }
`

/**
 * Abre la captura en su ventana, al lado de `from` (la pequeña), dentro del clic que la pide:
 * sin gesto el navegador la bloquea. Devuelve la ventana, o null si no se pudo abrir.
 */
export function openShotWindow(
  from: Window,
  src: string,
  ratio: number,
  title: string,
): Window | null {
  try {
    const screen = from.screen as Screen & { availLeft?: number; availTop?: number }
    const area = {
      left: screen.availLeft ?? 0,
      top: screen.availTop ?? 0,
      width: screen.availWidth,
      height: screen.availHeight,
    }
    const inner = bigSize(ratio, area)
    const { left, top } = shotPlacement(
      { left: from.screenX, top: from.screenY, width: from.outerWidth, height: from.outerHeight },
      { width: inner.width, height: inner.height + SHOT_FRAME },
      area,
    )
    const shot = from.open(
      '',
      SHOT_WINDOW,
      `popup,width=${inner.width},height=${inner.height},left=${left},top=${top}`,
    )
    if (!shot) return null
    // Ya abierta con otra captura: el navegador ignora el tamaño y el sitio pedidos, así que
    // se ajusta aquí (una ventana aparte sí se deja). Su barra se mide en la propia ventana.
    if (shot.document.documentElement.dataset.shot !== undefined) {
      try {
        shot.resizeTo(
          inner.width + shot.outerWidth - shot.innerWidth,
          inner.height + shot.outerHeight - shot.innerHeight,
        )
        shot.moveTo(left, top)
      } catch {
        // Si no deja, la captura se ve igual en la ventana como está.
      }
    }
    fillShotWindow(shot, src, title)
    shot.focus()
    return shot
  } catch {
    return null
  }
}

/** Pinta la captura en la ventana; si ya estaba abierta con otra, la cambia. */
function fillShotWindow(shot: Window, src: string, title: string) {
  const doc = shot.document
  doc.documentElement.lang = 'es'
  // La marca de que ya tiene una captura (openShotWindow la ajusta al reutilizarla).
  doc.documentElement.dataset.shot = ''
  const style = doc.createElement('style')
  style.textContent = SHOT_STYLE
  doc.head.replaceChildren(style)
  // Después del head: el título vive en él.
  doc.title = s.shotTitle(title)
  const close = doc.createElement('button')
  close.type = 'button'
  close.setAttribute('aria-label', s.closeBig)
  close.onclick = () => shot.close()
  const img = doc.createElement('img')
  img.alt = ''
  img.src = src
  close.append(img)
  const hint = doc.createElement('p')
  hint.textContent = s.shotHint
  doc.body.replaceChildren(close, hint)
  doc.onkeydown = (event) => {
    if (event.key === 'Escape') shot.close()
  }
}

// Chrome recuerda el tamaño de la ventana de Picture-in-Picture al cerrarla. Hasta v1.24.0 la
// captura grande agrandaba la ventana y esta marca quedaba puesta si se cerraba así: la
// siguiente se abre a su tamaño de siempre y la marca se quita.

/** Si la última ventana se cerró agrandada; quita la marca. */
export function takeGrown(host: Window): boolean {
  const storage = localStore(host)
  const grown = readText(storage, OVERLAY_GROWN_KEY) != null
  // Si no se puede quitar, cuenta como que no estaba.
  return removeKey(storage, OVERLAY_GROWN_KEY) && grown
}
