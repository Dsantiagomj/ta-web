// Lo que comparten las islas con escenas de la portada: encender un dibujo que esperaba, hacer
// respirar a las figuras y la profundidad con el ratón.
import { isStill } from './tabs-ui'

/** Pide un dibujo que esperaba (SceneImg con `later`). */
export function wake(img: HTMLImageElement): void {
  const { src, srcset } = img.dataset
  if (!src) return
  if (srcset) img.srcset = srcset
  img.src = src
  delete img.dataset.src
  delete img.dataset.srcset
}

/** Cambia la figura quieta de cada clase por su bucle; la función que devuelve la deja quieta. */
export function breathe(root: ParentNode): () => void {
  let on = true
  const figures = [...root.querySelectorAll<HTMLImageElement>('img[data-live]')]
  const rest = figures.map((img) => img.getAttribute('src') ?? '')
  figures.forEach((img, i) => {
    const loop = new Image()
    loop.src = (innerWidth < 800 ? img.dataset.liveSmall : img.dataset.live) ?? ''
    // Si no baja, se queda quieta.
    loop.decode().then(
      () => {
        if (on && rest[i]) img.src = loop.src
      },
      () => {},
    )
  })
  return () => {
    if (!on) return
    on = false
    figures.forEach((img, i) => {
      if (rest[i]) img.src = rest[i]
    })
  }
}

/**
 * Con ratón, las capas [data-depth] se separan (lo que se mueve cada una, en píxeles) y las
 * tarjetas [data-tilt] se inclinan esos grados hacia el puntero. Sin movimiento, nada.
 */
export function startDepth(section: HTMLElement, signal: AbortSignal): void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || isStill()) return
  const layers = [...section.querySelectorAll<HTMLElement>('[data-depth]')].map(
    (layer) => [layer, Number(layer.dataset.depth)] as const,
  )
  let [x, y, atX, atY, frame] = [0, 0, 0, 0, 0]
  const follow = () => {
    atX += (x - atX) * 0.09
    atY += (y - atY) * 0.09
    for (const [layer, reach] of layers)
      layer.style.translate = `${(atX * reach).toFixed(2)}px ${(atY * reach * 0.6).toFixed(2)}px`
    frame = Math.abs(x - atX) + Math.abs(y - atY) > 0.002 ? requestAnimationFrame(follow) : 0
  }
  section.addEventListener(
    'pointermove',
    (event) => {
      x = (event.clientX / innerWidth) * 2 - 1
      y = (event.clientY / innerHeight) * 2 - 1
      frame ||= requestAnimationFrame(follow)
    },
    { signal, passive: true },
  )
  signal.addEventListener('abort', () => cancelAnimationFrame(frame))
  for (const card of section.querySelectorAll<HTMLElement>('[data-tilt]')) {
    const reach = Number(card.dataset.tilt)
    card.addEventListener(
      'pointermove',
      (event) => {
        const box = card.getBoundingClientRect()
        const turn = (at: number, from: number, size: number) => ((at - from) / size) * 2 - 1
        card.style.setProperty('--ry', `${turn(event.clientX, box.left, box.width) * reach}deg`)
        card.style.setProperty('--rx', `${turn(event.clientY, box.top, box.height) * -reach}deg`)
      },
      { signal, passive: true },
    )
    card.addEventListener(
      'pointerleave',
      () => {
        card.style.removeProperty('--ry')
        card.style.removeProperty('--rx')
      },
      { signal },
    )
  }
}
