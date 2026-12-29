// «Crea tu personaje»: la cara elegida pasa a la muestra de al lado.
import { isStill } from '../tabs-ui'

const POP: Keyframe[] = [
  { transform: 'scale(0.5) rotate(-14deg)' },
  { transform: 'scale(1.12) rotate(4deg)', offset: 0.6 },
  { transform: 'none' },
]

export function start(section: HTMLElement): () => void {
  const stop = new AbortController()
  const face = section.querySelector<HTMLImageElement>('[data-you-face]')!
  const name = section.querySelector<HTMLElement>('[data-you-name]')!
  const show = () => {
    const input = section.querySelector<HTMLInputElement>('input:checked')
    const src = input?.nextElementSibling?.getAttribute('src')
    if (!input || !src || src === face.getAttribute('src')) return
    face.src = src
    name.textContent = input.value
    if (!isStill()) face.animate(POP, { duration: 400, easing: 'cubic-bezier(.2, .8, .2, 1)' })
  }
  section.addEventListener('change', show, { signal: stop.signal })
  // El navegador puede volver con otra cara ya elegida.
  show()
  return () => stop.abort()
}
