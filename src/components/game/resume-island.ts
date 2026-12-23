// La isla de «Seguir donde ibas» (PREM-8; DESIGN.md, Resume card). Solo se baja con sesión
// Premium: la pide AccountButton, como la de las misiones hechas, así que a los demás no les
// cuesta ni un byte. Fuera de React y sin nada por página: escucha en el documento y la ventana,
// así sigue sirviendo cuando la navegación del cliente cambia de página.
//
// - Una checklist: la casilla de un paso (`[data-step-check]`), o una casilla o el botón de una
//   misión (`[data-q-hit]`) dentro del paso abierto (`article.ck-step[data-step]`). Cuenta el
//   paso que se tocó.
// - Una guía: sus pasos son `li.qstep`. Tras moverse por ella, cuenta el último paso cuya parte
//   de arriba quedó en el primer 40 % de la pantalla.

import { localStore } from '@/lib/browser-storage/storage'
import { activeCharacter, readCharacters } from '@/lib/checklists/progress/character'
import { writeResume, type ResumeEntry } from '@/lib/resume/record'

/** Cuánto esperar tras moverse por una guía antes de apuntar dónde quedó. */
const SETTLE_MS = 800
/** Hasta dónde de la pantalla cuenta un paso como el que se lee. */
const READING_LINE = 0.4
/** El principio del texto de un paso de guía que se guarda. */
const STEP_CHARS = 140

const text = (element: Element | null | undefined) =>
  element?.textContent?.replace(/\s+/g, ' ').trim() ?? ''

function cut(value: string): string {
  if (value.length <= STEP_CHARS) return value
  const head = value.slice(0, STEP_CHARS)
  const space = head.lastIndexOf(' ')
  return `${(space > STEP_CHARS / 2 ? head.slice(0, space) : head).replace(/[\s,.;:]+$/, '')}…`
}

function save(entry: Omit<ResumeEntry, 'path' | 'at'>): void {
  const storage = localStore()
  if (!storage) return
  const character = activeCharacter(readCharacters(storage))?.id ?? null
  writeResume(storage, character, { ...entry, path: window.location.pathname, at: Date.now() })
}

const pageTitle = () => text(document.querySelector('main h1') ?? document.querySelector('h1'))

function saveChecklistStep(raw: string | undefined): void {
  const n = Number(raw)
  const total = document.querySelectorAll('.ck-row[data-n]').length
  if (!Number.isInteger(n) || n < 1 || n > total) return
  save({
    kind: 'checklist',
    title: pageTitle(),
    n,
    total,
    step: text(document.querySelector(`.ck-row[data-n="${n}"] .ck-row__t`)),
  })
}

const stepOf = (element: Element) =>
  element.closest<HTMLElement>('article.ck-step[data-step]')?.dataset.step

function onChecklistChange(event: Event): void {
  const target = event.target
  if (!(target instanceof HTMLInputElement)) return
  saveChecklistStep(target.dataset.stepCheck ?? stepOf(target))
}

function onChecklistClick(event: Event): void {
  const hit = event.target instanceof Element ? event.target.closest('[data-q-hit]') : null
  if (hit) saveChecklistStep(stepOf(hit))
}

function recordGuide(): void {
  const steps = [...document.querySelectorAll<HTMLElement>('li.qstep')]
  if (steps.length === 0) return
  const line = window.innerHeight * READING_LINE
  let index = -1
  steps.forEach((step, i) => {
    if (step.getBoundingClientRect().top <= line) index = i
  })
  if (index < 0) return
  const step = steps[index]!
  save({
    kind: 'guide',
    title: pageTitle(),
    n: index + 1,
    total: steps.length,
    step: cut(text(step.querySelector('p') ?? step)),
  })
}

let started = false
let timer: ReturnType<typeof setTimeout> | undefined

/** Arranca la isla una vez por pestaña. */
export function startResume(): void {
  if (started) return
  started = true
  // En captura: la checklist puede parar el evento en sus propios manejadores.
  document.addEventListener('change', onChecklistChange, true)
  document.addEventListener('click', onChecklistClick, true)
  window.addEventListener(
    'scroll',
    () => {
      clearTimeout(timer)
      timer = setTimeout(recordGuide, SETTLE_MS)
    },
    { passive: true },
  )
}
