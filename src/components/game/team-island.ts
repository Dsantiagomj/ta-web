// La isla de «Mi equipo» (PREM-9, DESIGN.md, Team): qué hicieron tus otros personajes en las
// páginas que ya listan misiones. Como quest-done-island.ts, solo la pide AccountButton con
// sesión Premium (el presupuesto de JavaScript de las guías está al límite) y es DOM sin React.
// Con un solo personaje no pinta nada.
//
// - La guía de una misión (`.qd[data-qdone]`): «¿Con quién juegas?», en guide-who.ts.
// - La página de un logro (`.lo [data-q]`): su isla (achievement-progress.ts) pinta, y aquí se lee y
//   se guarda (`setWholeTeam`).
//
// Lo que hizo cada uno, y cómo se marca por ellos, está en team-progress.ts.

import { localStore } from '@/lib/browser-storage/storage'
import type { Character } from '@/lib/checklists/progress/character'
import { parseQuestMark, type QuestMark } from '@/lib/checklists/progress/quest-mark'

import { guideWho } from './guide-who'
import './team.css'
import { setWholeTeam } from './quest-team'
import { CHECK, face, make, type RowMenu, type Target, type Team } from './team-parts'
import { teamProgress } from './team-progress'
import { teamStrings as s } from './team-strings'

/** Lo que el servidor deja en la página y la isla lee. */
const MARKED = '.qd[data-qdone], .lo [data-q]'
const SHEET_QUERY = '(min-width: 40rem)'
const EXIT_MS = 220

/** Las misiones de la página, una a una. */
function pageIds(): number[] {
  return [...document.querySelectorAll<HTMLElement>(MARKED)].flatMap((node) => [
    ...parseQuestMark(node.dataset.qdone ?? node.dataset.q ?? '').ids,
  ])
}

let started = false

/**
 * Arranca la isla una vez por pestaña; sin localStorage no hay personajes que leer. Devuelve
 * cómo pararla (los tests; la página la deja puesta).
 */
export function startTeam(): () => void {
  if (started) return () => {}
  const storage = localStore()
  if (!storage) return () => {}
  started = true

  const data = teamProgress(storage, {
    ids: pageIds,
    paint: () => render(),
    switched: () => closePop(false),
  })
  const { did, flip, change } = data

  /** A quién se nombra en el aviso: a uno, por su nombre; a varios, como diga `many`. */
  const named =
    (many: RowMenu['many'] = () => s.everyoneElse) =>
    (saved: Target[]) =>
      saved.length === 1 ? saved[0]!.c.name : many(saved.length)

  /** «Marcar para todos» (los que faltan) o «Desmarcar a todos» (cuando ya la hicieron todos). */
  const everyone = (list: Character[], mark: QuestMark): Target[] => {
    const missing = list.filter((c) => !did(c, mark))
    return (missing.length > 0 ? missing : list).map((c) => flip(c, mark))
  }

  // ---------- el menú de una fila ----------
  interface Popover {
    el: HTMLElement
    scrim: HTMLElement
    opener: HTMLElement
    mark: QuestMark
    quest: string
    who: RowMenu['who']
    many: RowMenu['many']
  }
  let pop: Popover | undefined

  const place = () => {
    if (!pop) return
    const { el, opener } = pop
    const wide = typeof matchMedia === 'function' && matchMedia(SHEET_QUERY).matches
    if (!wide) {
      el.style.removeProperty('top')
      el.style.removeProperty('left')
      return
    }
    // Junto a las caras; sin sitio debajo, encima.
    const r = opener.getBoundingClientRect()
    const gap = 6
    const edge = 12
    const h = el.offsetHeight
    const below = r.bottom + gap + h < window.innerHeight - edge
    el.style.top = `${below ? r.bottom + gap : Math.max(edge, r.top - h - gap)}px`
    el.style.left = `${Math.max(edge, Math.min(r.left, window.innerWidth - el.offsetWidth - edge))}px`
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') closePop(true)
  }

  function closePop(focusBack: boolean) {
    if (!pop) return
    const { el, scrim, opener } = pop
    pop = undefined
    opener.setAttribute('aria-expanded', 'false')
    document.removeEventListener('keydown', onKey)
    window.removeEventListener('resize', place)
    window.removeEventListener('scroll', place, true)
    const gone = () => {
      el.remove()
      scrim.remove()
    }
    // Sale animado; con movimiento reducido, de golpe.
    el.dataset.closing = ''
    scrim.dataset.closing = ''
    if (
      typeof matchMedia === 'function' &&
      matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      gone()
    } else {
      setTimeout(gone, EXIT_MS)
    }
    if (focusBack) opener.focus()
  }

  const fillPop = () => {
    if (!pop) return
    const { el, mark, quest, who, many } = pop
    const heads = who()
    const signature = heads.map((c) => c.id).join(',')
    // Una vez construido, solo cambian los estados: el foco se queda en el botón pulsado.
    if (el.dataset.sig !== signature) {
      el.dataset.sig = signature
      const title = make('p', 'tm-pop__t', quest)
      const rows = make('div', 'tm-pop__list')
      for (const c of heads) {
        const button = make('button', 'tm-pop__pj')
        button.type = 'button'
        const name = document.createElement('span')
        name.textContent = c.name
        // Un nombre largo se corta con puntos suspensivos; el title lo lleva entero (UX-05).
        name.title = c.name
        const check = document.createElement('span')
        check.className = 'qd__ck'
        check.innerHTML = CHECK
        button.append(face(c), name, check)
        button.addEventListener('click', () => {
          void change([flip(c, mark)], quest)
        })
        rows.append(button)
      }
      const all = make('button', 'tm-pop__all')
      all.type = 'button'
      all.addEventListener('click', () => {
        void change(everyone(who(), mark), quest, named(many))
      })
      el.replaceChildren(title, rows, all)
    }
    const buttons = el.querySelectorAll<HTMLElement>('.tm-pop__pj')
    heads.forEach((c, index) => {
      const on = did(c, mark)
      buttons[index]?.setAttribute('aria-pressed', String(on))
      buttons[index]?.setAttribute('aria-label', s.toggleLabel(c.name, on))
    })
    el.querySelector('.tm-pop__all')!.textContent = heads.every((c) => did(c, mark))
      ? s.unmarkAll
      : s.markAll
  }

  const openPop = (
    opener: HTMLElement,
    mark: QuestMark,
    quest: string,
    { who, label, many }: RowMenu,
  ) => {
    // Otra vez en el mismo sitio, se cierra.
    if (pop?.opener === opener) return closePop(true)
    closePop(false)
    const scrim = make('div', 'tm-scrim')
    scrim.addEventListener('click', () => closePop(true))
    const el = make('div', 'tm-pop')
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-label', label(quest))
    document.body.append(scrim, el)
    pop = { el, scrim, opener, mark, quest, who, many }
    opener.setAttribute('aria-expanded', 'true')
    fillPop()
    place()
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    el.querySelector<HTMLElement>('.tm-pop__pj')?.focus()
  }

  // ---------- la guía de una misión: «¿Con quién juegas?» ----------
  const whole: Team = { did, flip, change, repaint: () => guide.paint(), menu: openPop }
  const guide = guideWho(storage, data.characters, whole)

  // ---------- pintar y desmontar ----------
  const teardown = () => {
    closePop(false)
    setWholeTeam(null)
    guide.stop()
    // Nada que esperar: la guía suelta el sitio que guardaba para las caras (mode-script.ts).
    delete document.documentElement.dataset.team
    for (const node of document.querySelectorAll('[data-tm]')) node.remove()
  }

  function render() {
    const state = data.state()
    if (state === 'alone' || state === 'lost') return teardown()
    // Lo de los demás aún se lee: la página de un logro espera.
    if (state === 'waiting') return setWholeTeam(undefined)
    guide.paint()
    setWholeTeam(whole)
    fillPop()
  }

  data.read()

  // La navegación del cliente trae páginas nuevas: se mira lo que traen de marcado. Lo que
  // pinta la isla no lleva estos atributos, así que no se llama a sí misma.
  let queued = false
  const marked = (node: Node) =>
    node instanceof Element && (node.matches(MARKED) || node.querySelector(MARKED) !== null)
  const observer = new MutationObserver((records) => {
    if (queued || !records.some((record) => [...record.addedNodes].some(marked))) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      data.read()
    })
  })
  observer.observe(document.body, { childList: true, subtree: true })

  return () => {
    observer.disconnect()
    data.stop()
    teardown()
    started = false
  }
}
