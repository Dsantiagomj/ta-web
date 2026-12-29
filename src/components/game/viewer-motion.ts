// El movimiento del visor de capturas (DESIGN.md, Figure): la imagen crece desde el sitio de su
// miniatura y vuelve a él, y al pasar a otra entra por su lado. Con movimiento reducido, nada.

/** Las curvas y los tiempos de theme.css, que la API de animaciones no lee de una variable. */
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const GROW_MS = 340
/** `--duration-base`: lo que el visor sigue a la vista después de cerrarse. */
const SHRINK_MS = 220

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * La imagen grande puesta encima de su miniatura. Una miniatura que recorta (object-fit: cover)
 * enseña solo el centro: la grande se recorta igual, para que al soltarla no salte.
 */
export function overThumb(
  image: DOMRect,
  thumb: DOMRect,
  { cover, radius }: { cover: boolean; radius: number },
): Keyframe {
  const scale = Math[cover ? 'max' : 'min'](thumb.width / image.width, thumb.height / image.height)
  const x = thumb.x + thumb.width / 2 - (image.x + image.width / 2)
  const y = thumb.y + thumb.height / 2 - (image.y + image.height / 2)
  const cut = (big: number, small: number) => Math.max(0, (big - small / scale) / 2)
  return {
    transform: `translate(${x}px, ${y}px) scale(${scale})`,
    clipPath: `inset(${cut(image.height, thumb.height)}px ${cut(image.width, thumb.width)}px round ${radius / scale}px)`,
  }
}

const PLACE: Keyframe = { transform: 'none', clipPath: 'inset(0px 0px round 0px)' }

function thumbFrame(image: HTMLElement, thumb: HTMLElement): Keyframe | null {
  const small = thumb.getBoundingClientRect()
  const big = image.getBoundingClientRect()
  if (!small.width || !big.width) return null
  const style = getComputedStyle(thumb)
  return overThumb(big, small, {
    cover: style.objectFit === 'cover',
    radius: Number.parseFloat(style.borderTopLeftRadius) || 0,
  })
}

export function grow(image: HTMLElement, thumb: HTMLElement | null) {
  // Al reabrir la misma, la salida de antes la dejó encima de su miniatura.
  for (const animation of image.getAnimations?.() ?? []) animation.cancel()
  const from = !calm() && thumb && thumbFrame(image, thumb)
  if (from) image.animate([from, PLACE], { duration: GROW_MS, easing: EASE_OUT })
}

/** De vuelta a su miniatura, que se trae a la vista si se fue mientras se pasaba de una a otra. */
export function shrink(image: HTMLElement, thumb: HTMLElement | null) {
  if (!thumb) return
  const at = thumb.getBoundingClientRect()
  if (at.bottom < 80 || at.top > innerHeight) {
    thumb.scrollIntoView({ block: 'center', behavior: 'instant' })
  }
  const to = !calm() && thumbFrame(image, thumb)
  if (to) image.animate([PLACE, to], { duration: SHRINK_MS, easing: EASE_OUT, fill: 'forwards' })
}

/** Al pasar a la siguiente entra por la derecha; a la anterior, por la izquierda. */
export function slide(image: HTMLElement, side: 1 | -1) {
  if (calm()) return
  image.animate([{ opacity: 0, transform: `translateX(${side * 3}rem)` }, { transform: 'none' }], {
    duration: GROW_MS,
    easing: EASE_OUT,
  })
}
