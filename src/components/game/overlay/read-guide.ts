// Lo que la ventana «Encima del juego» enseña, leído de la página de /compacto que ya está
// pintada: los pasos (.qstep) y Necesitarás (.needs__items, .needs__notes). Así la guía no
// viaja dos veces (en el HTML y otra vez en las props de la isla).

import { overlayStepKey } from '@/lib/browser-storage/keys'
import {
  jsonText,
  readKey,
  writeKey,
  type StorageLike,
  type StoredKey,
} from '@/lib/browser-storage/storage'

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

/**
 * La siguiente misión del logro: lo que dice de ella el final de la guía (QuestEnd) o, en compacto, su
 * tarjeta (NextQuestCard).
 */
export interface OverlayNext {
  slug: string
  href: string
  title: string
  /** «Nivel 35. Te la da Aisling [7,-19] al terminar esta.», o lo que se sepa de ella. */
  meta: string
}

export interface OverlayGuide {
  steps: OverlayStep[]
  /** «Empieza con Oto [4,-2]», en HTML; vacío si la guía no lo dice. */
  start: string
  /** Cada fila de Necesitarás (objetos y notas), en HTML. */
  needs: string[]
  /** Lo que marca su «Marcar como hecha» (`data-qdone`); null si no tiene misión. */
  mark: string | null
  /** null si es la última del logro o la siguiente no tiene guía publicada. */
  next: OverlayNext | null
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

function readNext(root: ParentNode): OverlayNext | null {
  // El final también puede llevar al siguiente logro: ese no es una guía y no lleva la marca.
  const card = root.querySelector<HTMLAnchorElement>('a.nextq, a[data-next-quest]')
  if (!card) return null
  const text = (part: string) => card.querySelector(part)?.textContent?.trim() ?? ''
  return {
    slug: new URL(card.href).pathname.split('/').at(-1)!,
    href: card.href,
    title: text('.nextq__t, .fin__title'),
    meta: text('.nextq__m, .fin__meta'),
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
  const starts = root.querySelector('.qhead__start')?.cloneNode(true) as Element | undefined
  if (starts) absolutize(starts)
  const mark = root.querySelector<HTMLElement>('.qd[data-qdone]')?.dataset.qdone ?? null
  return { steps, start: starts?.innerHTML.trim() ?? '', needs, mark, next: readNext(root) }
}

/**
 * La guía de Torrente Arcano de una misión: su página en la web, leída como la ventana de la
 * guía lee la suya (readGuide). Con `<base>`, las imágenes y los enlaces relativos de esa página
 * salen en URL absolutas de esa página.
 */
export async function loadQuestGuide(href: string): Promise<OverlayGuide> {
  const response = await fetch(href, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`La guía respondió ${response.status}`)
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
  const base = doc.createElement('base')
  base.href = href
  doc.head.prepend(base)
  return readGuide(doc)
}

export { overlayStepKey }

/**
 * El almacenamiento llega como función: en modo privado estricto ya leer `localStorage` lanza,
 * y así ese error también se atrapa.
 */
type Store<K extends 'getItem' | 'setItem'> = () => Pick<StorageLike, K> | null

/**
 * El paso de cada personaje, por su id. Sin id, el de quien no tiene personaje y el de antes de que
 * cada uno tuviera el suyo, que se guardaba como un número solo.
 */
type Steps = Record<string, number>

const isStep = (value: unknown): value is number => Number.isInteger(value) && Number(value) > 0

const stepsKey = (slug: string): StoredKey<Steps> => ({
  name: overlayStepKey(slug),
  parse: jsonText((raw) => {
    if (isStep(raw)) return { '': raw }
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {}
    return Object.fromEntries(Object.entries(raw).filter(([, step]) => isStep(step)))
  }),
  text: JSON.stringify,
})

const readSteps = (storage: Store<'getItem'>, slug: string) =>
  readKey({ getItem: (key) => storage()?.getItem(key) ?? null }, stepsKey(slug))

/**
 * El paso guardado de ese personaje (`who`, vacío sin personaje), dentro de la guía: otra versión de
 * la guía puede tener menos pasos. Si no tiene, vale el que se guardó sin saber de quién era, salvo
 * el último: esa guía la acabó alguien, quizá con otro personaje.
 */
export function savedStep(storage: Store<'getItem'>, slug: string, who: string, total: number) {
  const last = total - 1
  if (last < 1) return 0
  const steps = readSteps(storage, slug)
  const own = steps[who]
  if (own !== undefined) return Math.min(own, last)
  const old = steps[''] ?? 0
  return old < last ? old : 0
}

/** Sin almacenamiento (modo privado estricto), la ventana empieza en el paso 1 la próxima vez. */
export function saveStep(
  storage: Store<'getItem' | 'setItem'>,
  slug: string,
  who: string,
  step: number,
): void {
  // El que no se sabía de quién era pasa a ser de quien avanza.
  const { '': _old, ...others } = readSteps(storage, slug)
  writeKey({ setItem: (key, text) => storage()?.setItem(key, text) }, stepsKey(slug), {
    ...others,
    [who]: step,
  })
}
