// Lo que la ventana «Encima del juego» enseña, leído de la página de /compacto que ya está
// pintada: los pasos (.qstep) y Necesitarás (.needs__items, .needs__notes). Así la guía no
// viaja dos veces (en el HTML y otra vez en las props de la isla).

import { overlayStepKey } from '@/lib/browser-storage/keys'
import { readText, writeText, type StorageLike } from '@/lib/browser-storage/storage'

export interface OverlayShot {
  /** La captura entera, la del visor. */
  full: string
  /** La pequeña, la de la rejilla del paso. */
  thumb: string
  /** Las medidas que dice la página, para guardarle el sitio mientras baja. */
  width?: string
  height?: string
}

export interface OverlayStep {
  /** El texto del paso, sin las capturas: HTML de la propia página, con las URL absolutas. */
  html: string
  shots: OverlayShot[]
}

export interface OverlayGuide {
  steps: OverlayStep[]
  /** Cada fila de Necesitarás (objetos y notas), en HTML. */
  needs: string[]
}

/**
 * Las URL relativas pasan a absolutas: la ventana es otro documento (about:blank), y una
 * imagen o un enlace relativo podría no encontrar su sitio.
 */
export function absolutize(node: Element) {
  for (const img of node.querySelectorAll('img')) {
    img.setAttribute('src', img.src)
    img.removeAttribute('srcset')
    img.removeAttribute('sizes')
  }
  for (const source of node.querySelectorAll('picture source')) source.remove()
  for (const link of node.querySelectorAll('a[href]')) {
    link.setAttribute('href', (link as HTMLAnchorElement).href)
  }
}

export function readGuide(root: ParentNode): OverlayGuide {
  const steps = [...root.querySelectorAll('.qstep')].map((step) => {
    const body = step.querySelector('.qstep__body')?.cloneNode(true) as Element | undefined
    if (!body) return { html: '', shots: [] }
    const shots = [...body.querySelectorAll<HTMLAnchorElement>('a[data-image-viewer]')].map(
      (link) => {
        const img = link.querySelector('img')
        return {
          full: link.href,
          thumb: img?.src || link.href,
          width: img?.getAttribute('width') ?? undefined,
          height: img?.getAttribute('height') ?? undefined,
        }
      },
    )
    // Las capturas van aparte («Ver capturas» de la ventana). Las coordenadas que llevaban
    // encima se quedan en el texto, en una línea al final, para seguir copiando su /travel.
    const coords = [...body.querySelectorAll('.figs__coord .coord')]
    if (coords.length > 0) {
      const line = body.ownerDocument.createElement('p')
      line.className = 'ov__coords'
      line.append(...coords)
      body.append(line)
    }
    for (const node of body.querySelectorAll('details[data-shots], .figs')) node.remove()
    absolutize(body)
    return { html: body.innerHTML.trim(), shots }
  })
  const needs = [...root.querySelectorAll('.needs__items > li, .needs__notes > li')].map((row) => {
    const copy = row.cloneNode(true) as Element
    absolutize(copy)
    return copy.innerHTML.trim()
  })
  return { steps, needs }
}

export { overlayStepKey }

/**
 * El almacenamiento llega como función: en modo privado estricto ya leer `localStorage` lanza,
 * y así ese error también se atrapa.
 */
type Store<K extends 'getItem' | 'setItem'> = () => Pick<StorageLike, K> | null

/** El paso guardado, dentro de la guía (otra versión de la guía puede tener menos pasos). */
export function savedStep(storage: Store<'getItem'>, slug: string, total: number) {
  if (total === 0) return 0
  const raw = readText({ getItem: (key) => storage()?.getItem(key) ?? null }, overlayStepKey(slug))
  const n = Number(raw)
  return Number.isInteger(n) && n > 0 ? Math.min(n, total - 1) : 0
}

/** Sin almacenamiento (modo privado estricto), la ventana empieza en el paso 1 la próxima vez. */
export function saveStep(storage: Store<'setItem'>, slug: string, step: number): void {
  writeText(
    { setItem: (key, text) => storage()?.setItem(key, text) },
    overlayStepKey(slug),
    String(step),
  )
}
