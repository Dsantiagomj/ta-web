// Lo que la ventana «Encima del juego» de una checklist enseña, leído de la página ya pintada
// (ChecklistParts) y de lo que la isla de la checklist (progress-ui.ts) pinta encima: lo hecho,
// los candados y el PNJ de cada misión. La ventana no lleva su propio progreso: marca con los
// botones de la página, y así valen los candados, «Deshacer», los personajes de solo lectura y
// la sincronización de la cuenta, igual que en la página.

import { absolutize, readGuide, type OverlayStep } from './read-guide'

/** Lo que pintó la isla en la fila (`data-state`): hecha, esperando a sus hijas, a medias o no. */
export type QuestState = 'done' | 'wait' | 'stop' | 'todo'

/**
 * Cómo se marca: `quest` con su ✓; `stop` es la que Torre deja a medias en este paso («Avanza
 * hasta…»), que no se marca hecha sino que el paso la deja en su parada; `take`, la que solo se
 * toma, que no tiene ✓.
 */
export type QuestMark = 'quest' | 'stop' | 'take'

export interface ChecklistQuest {
  /** Su clave en el progreso (`data-q`). */
  id: string
  name: string
  /** Su guía en la web, en URL absoluta; null si todavía no tiene. */
  href: string | null
  /** «Niv. 20», o vacío. */
  level: string
  /** El PNJ que la da, cuando la isla ya lo trajo. */
  npc: string
  /** Dónde empieza: el HTML de sus coordenadas, que copian su /travel. */
  start: string
  /** Su tipo y la nota de Torre. */
  notes: string[]
  /** Por qué no se puede marcar aquí («Hecha en el paso 9»), o vacío. */
  lock: string
  locked: boolean
  state: QuestState
  mark: QuestMark
  /** Las líneas de Torre en su ruta («Avanza hasta vencer al Rey Nidas.»). */
  lines: string[]
}

export interface ChecklistStep {
  n: number
  label: string
  zone: string
  /** Marcado en la página (su «Completar paso» pulsado). */
  done: boolean
  quests: ChecklistQuest[]
}

/** Dónde está la ventana: el índice del paso y el de la misión dentro de él. */
export interface OverlayPosition {
  step: number
  quest: number
}

const text = (node: Element | null | undefined) => node?.textContent?.trim() ?? ''

function readQuest(row: HTMLElement): ChecklistQuest {
  const hit = row.querySelector<HTMLButtonElement>('[data-q-hit]')
  const link = row.querySelector<HTMLAnchorElement>('a.ck-q__t')
  const lock = row.querySelector<HTMLElement>('[data-ck-lock]')
  const state = row.dataset.state
  return {
    id: row.dataset.q ?? '',
    name: row.dataset.qName ?? text(row.querySelector('.ck-q__t')),
    href: link ? link.href : null,
    level: text(row.querySelector('.ck-q__lv')),
    npc: text(row.querySelector('[data-ck-npc]')),
    start: row.querySelector('[data-ck-start]')?.innerHTML.trim() ?? '',
    notes: [...row.querySelectorAll('.ck-q__m:not([data-ck-npc]):not([data-ck-lock])')]
      .map(text)
      .filter(Boolean),
    lock: lock && !lock.hidden ? text(lock) : '',
    // Antes de que la isla arranque, todos los ✓ esperan apagados: eso no es un candado.
    locked: Boolean(hit?.disabled && !hit.hasAttribute('data-ck-wait')),
    state: state === 'done' || state === 'wait' || state === 'stop' ? state : 'todo',
    mark: !hit ? 'take' : row.querySelector('.ck-line--stop') ? 'stop' : 'quest',
    lines: [...row.querySelectorAll('.ck-line')].map(text).filter(Boolean),
  }
}

/** El nombre del paso, sin el «Paso 3» que su título lleva para los lectores de pantalla. */
function stepLabel(article: Element) {
  const title = article.querySelector('.ck-dh__t')?.cloneNode(true) as Element | undefined
  for (const hidden of title?.querySelectorAll('.sr-only') ?? []) hidden.remove()
  return text(title)
}

export function readChecklist(root: ParentNode): ChecklistStep[] {
  return [...root.querySelectorAll<HTMLElement>('.ck-step[data-step]')]
    .map((article) => ({
      n: Number(article.dataset.step),
      label: stepLabel(article),
      zone: text(article.querySelector('.ck-dh__zone')),
      done: article.querySelector('[data-complete]')?.getAttribute('aria-pressed') === 'true',
      quests: [...article.querySelectorAll<HTMLElement>('.ck-q[data-q]')].map(readQuest),
    }))
    .sort((a, b) => a.n - b.n)
}

/** El porcentaje de la checklist que pintó la isla en su barra, de 0 a 100. */
export function readPct(root: ParentNode): number {
  const value = Number(root.querySelector('[data-ck-bar]')?.getAttribute('aria-valuenow'))
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0
}

/**
 * El texto de Torre del paso n, quién lo inicia y su nota, en HTML con las URL absolutas. Aparte
 * de readChecklist, que corre con cada cambio de la página: solo hace falta el del paso que se ve.
 */
export function readStepHtml(root: ParentNode, n: number) {
  const article = root.querySelector(`.ck-step[data-step="${n}"]`)
  if (!article) return ''
  const box = article.ownerDocument.createElement('div')
  for (const node of article.querySelectorAll('.ck-dh .ck-text, .ck-dh__fn, .ck-note')) {
    box.append(node.cloneNode(true))
  }
  // Los enlaces a otro paso de la misma página no llevan a nada desde la ventana: su texto.
  for (const link of box.querySelectorAll('a[href^="#"]')) link.replaceWith(...link.childNodes)
  absolutize(box)
  return box.innerHTML.trim()
}

/** Ya no pide nada en este paso: hecha, o la que se deja a medias ya en su parada. */
const settled = (quest: ChecklistQuest) =>
  quest.state === 'done' || (quest.mark === 'stop' && quest.state === 'stop')

/**
 * La misión a la que pasa la ventana después de `from`: la siguiente del paso que no está hecha
 * (también las que solo se toman o se dejan a medias, para verlas); sin ninguna después, la
 * primera que quedó por marcar. -1: todas las que se marcan están hechas y el paso, listo.
 */
export function nextInStep(step: ChecklistStep, from: number): number {
  const after = step.quests.findIndex((quest, index) => index > from && !settled(quest))
  if (after >= 0) return after
  return step.quests.findIndex((quest) => quest.mark === 'quest' && quest.state !== 'done')
}

/** El paso al que se sigue: el siguiente sin hacer, o uno anterior que quedó sin hacer; o -1. */
export function nextStep(steps: ChecklistStep[], from: number): number {
  const after = steps.findIndex((step, index) => index > from && !step.done)
  if (after >= 0) return after
  return steps.findIndex((step, index) => index !== from && !step.done)
}

/** La primera misión del paso que todavía pide algo, o la primera. */
export function firstPending(step: ChecklistStep): number {
  return Math.max(
    0,
    step.quests.findIndex((quest) => !settled(quest)),
  )
}

/**
 * Dónde abre la ventana: en el paso abierto en la página (el número de `.ck-step[data-open]`),
 * o si no en el primero sin hacer; en su primera misión pendiente.
 */
export function startAt(steps: ChecklistStep[], open: number | null): OverlayPosition {
  let step = open === null ? -1 : steps.findIndex((one) => one.n === open)
  if (step < 0)
    step = Math.max(
      0,
      steps.findIndex((one) => !one.done),
    )
  return { step, quest: steps[step] ? firstPending(steps[step]) : 0 }
}

/**
 * La guía de Torrente Arcano de una misión: su página en la web, leída como la ventana de la
 * guía lee la suya (readGuide). Con `<base>`, las imágenes y los enlaces relativos de esa página
 * salen en URL absolutas de esa página.
 */
export async function loadQuestGuide(href: string): Promise<OverlayStep[]> {
  const response = await fetch(href, { credentials: 'same-origin' })
  if (!response.ok) throw new Error(`La guía respondió ${response.status}`)
  const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
  const base = doc.createElement('base')
  base.href = href
  doc.head.prepend(base)
  return readGuide(doc).steps
}
