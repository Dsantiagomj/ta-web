// Lo que una checklist apunta para «Seguir donde ibas» (PREM-8): el paso que se tocó, por la casilla
// de un paso (`[data-step-check]`), o por una casilla o el botón de una misión (`[data-q-hit]`) dentro
// del paso abierto (`article.ck-step[data-step]`). Va con la isla de la checklist, y no con la de
// Premium (game/resume-island.ts), porque se puede marcar antes de que la cuenta responda.
import { keepResume, squeeze } from '@/lib/resume/keep'

function keepStep(raw: string | undefined): void {
  const n = Number(raw)
  const total = document.querySelectorAll('.ck-row[data-n]').length
  if (!Number.isInteger(n) || n < 1 || n > total) return
  keepResume({
    kind: 'checklist',
    n,
    total,
    step: squeeze(document.querySelector(`.ck-row[data-n="${n}"] .ck-row__t`)),
  })
}

const stepOf = (element: Element) =>
  element.closest<HTMLElement>('article.ck-step[data-step]')?.dataset.step

function onChange({ target }: Event): void {
  if (target instanceof HTMLInputElement) keepStep(target.dataset.stepCheck ?? stepOf(target))
}

function onClick({ target }: Event): void {
  const hit = target instanceof Element ? target.closest('[data-q-hit]') : null
  if (hit) keepStep(stepOf(hit))
}

/** Escucha lo que se marca en la checklist de la página. Devuelve cómo dejar de escuchar. */
export function followSteps(): () => void {
  // En captura: la checklist puede parar el evento en sus propios manejadores.
  document.addEventListener('change', onChange, true)
  document.addEventListener('click', onClick, true)
  return () => {
    document.removeEventListener('change', onChange, true)
    document.removeEventListener('click', onClick, true)
  }
}
