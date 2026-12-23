// La isla de «Seguir donde ibas» (PREM-8; DESIGN.md, Resume card). Solo se baja con sesión
// Premium: la pide AccountButton, como la de las misiones hechas, así que a los demás no les
// cuesta ni un byte. Fuera de React y sin nada por página: escucha en la ventana, así sigue sirviendo
// cuando la navegación del cliente cambia de página.
//
// - Una guía: sus pasos son `li.qstep`. Tras moverse por ella, cuenta el último paso cuya parte
//   de arriba quedó en el primer 40 % de la pantalla.
// - Una checklist: la apunta su propia isla (components/checklist/resume-step.ts), que ya está cuando
//   se puede marcar. Al arrancar, esta guarda lo que se marcó antes de saber que hay Premium.

import { confirmResume, keepResume, squeeze } from '@/lib/resume/keep'

/** Cuánto esperar tras moverse por una guía antes de apuntar dónde quedó. */
const SETTLE_MS = 800
/** Hasta dónde de la pantalla cuenta un paso como el que se lee. */
const READING_LINE = 0.4
/** El principio del texto de un paso de guía que se guarda. */
const STEP_CHARS = 140

function cut(value: string): string {
  if (value.length <= STEP_CHARS) return value
  const head = value.slice(0, STEP_CHARS)
  const space = head.lastIndexOf(' ')
  return `${(space > STEP_CHARS / 2 ? head.slice(0, space) : head).replace(/[\s,.;:]+$/, '')}…`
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
  keepResume({
    kind: 'guide',
    n: index + 1,
    total: steps.length,
    step: cut(squeeze(step.querySelector('p') ?? step)),
  })
}

let started = false
let timer: ReturnType<typeof setTimeout> | undefined

/** Arranca la isla una vez por pestaña. */
export function startResume(): void {
  if (started) return
  started = true
  confirmResume()
  const settle = () => {
    clearTimeout(timer)
    timer = setTimeout(recordGuide, SETTLE_MS)
  }
  window.addEventListener('scroll', settle, { passive: true })
  // Ya se movió por la guía antes de que llegara la isla.
  if (window.scrollY > 0) settle()
}
