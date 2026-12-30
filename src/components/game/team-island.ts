// La isla de «Mi equipo» (PREM-9, DESIGN.md, Team): qué hicieron tus otros personajes en las
// páginas que ya listan misiones. Como quest-done-island.ts, solo la pide AccountButton con
// sesión Premium (el presupuesto de JavaScript de las guías está al límite) y es DOM sin React.
// Con un solo personaje no pinta nada.
//
// - La guía de una misión (`.qd[data-qdone]`): «¿Con quién juegas?», en guide-who.ts.
// - Logros y guías de Dofus: sobre cada lista (`.lq__list`) un resumen por personaje y un
//   filtro, y al final de cada fila (`li.lq__item[data-q]`) las caras de los demás, que abren un
//   menú (una hoja desde abajo en el móvil) para marcar por personaje o para todos.
// - La página de un logro (`.lo [data-q]`): su isla (achievement-progress.ts) pinta, y aquí se lee y
//   se guarda (`setWholeTeam`).
//
// Lo que hizo cada uno, y cómo se marca por ellos, está en team-progress.ts.

import { localStore } from '@/lib/browser-storage/storage'
import { activeCharacter, type Character } from '@/lib/checklists/progress/character'
import { parseQuestMark, type QuestMark } from '@/lib/checklists/progress/quest-mark'

import { guideWho } from './guide-who'
import './team.css'
import { setWholeTeam } from './quest-team'
import { CHECK, face, make, type RowMenu, type Target, type Team } from './team-parts'
import { teamProgress } from './team-progress'
import { teamStrings as s } from './team-strings'

/** Lo que el servidor deja en la página y la isla lee. */
const MARKED = '.qd[data-qdone], li.lq__item[data-q], .lo [data-q]'
/** Desde cuántos personajes el resumen esconde los nombres en el móvil. */
const MANY = 6
const SHEET_QUERY = '(min-width: 40rem)'
const EXIT_MS = 220

type Filter = 'all' | 'missing' | 'everyone'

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
  const { did, flip, change, others } = data
  const me = () => activeCharacter(data.characters())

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
    { who, label, many }: RowMenu = { who: others, label: s.popoverLabel },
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

  // ---------- logros y guías de Dofus: el resumen y las caras de cada fila ----------
  const FILTERS: [Filter, string][] = [
    ['all', s.filterAll],
    ['missing', s.filterMissing],
    ['everyone', s.filterEveryone],
  ]

  const paintList = (list: HTMLElement) => {
    const rows = [...list.querySelectorAll<HTMLElement>(':scope > li.lq__item[data-q]')]
    if (rows.length === 0) return
    const active = me()
    const roster = active ? [active, ...others()] : others()

    let sum = list.parentElement?.querySelector<HTMLElement>(
      `:scope > .tm-sum[data-for="${indexOf(list)}"]`,
    )
    if (!sum) {
      sum = make('div', 'tm-sum')
      sum.dataset.for = indexOf(list)
      const chips = make('ul', 'tm-sum__pjs')
      chips.setAttribute('role', 'list')
      const group = make('div', 'tm-filter')
      group.setAttribute('role', 'group')
      group.setAttribute('aria-label', s.filterLabel)
      for (const [value, label] of FILTERS) {
        const button = make('button', 'tm-filter__b hit-target', label)
        button.type = 'button'
        button.dataset.filter = value
        button.addEventListener('click', () => {
          list.dataset.tmFilter = value
          paintList(list)
        })
        group.append(button)
      }
      sum.append(chips, group)
      // Antes del «3 de 10 misiones hechas» si ya está; si llega después, se pone detrás.
      const lead = list.previousElementSibling?.classList.contains('lq-sum')
        ? list.previousElementSibling
        : list
      lead.before(sum)
      const empty = make('p', 'empty tm-empty')
      empty.hidden = true
      list.after(empty)
    }
    const filter = (list.dataset.tmFilter as Filter | undefined) ?? 'all'

    // Cuánto lleva cada uno.
    const chips = sum.querySelector<HTMLElement>('.tm-sum__pjs')!
    chips.toggleAttribute('data-many', roster.length >= MANY)
    chips.replaceChildren(
      ...roster.map((c) => {
        const n = rows.filter((row) => {
          const mark = parseQuestMark(row.dataset.q!)
          return did(c, mark)
        }).length
        const chip = make('li', n === rows.length ? 'tm-chip is-full' : 'tm-chip')
        chip.style.setProperty('--ratio', String(n / rows.length))
        const name = make('span', 'tm-chip__n', c.name)
        if (c === active) {
          const you = document.createElement('i')
          you.textContent = ` ${s.you}`
          name.append(you)
        }
        const count = document.createElement('b')
        count.textContent = `${n}/${rows.length}`
        chip.title = s.chipLabel(c.name, c === active, n, rows.length)
        chip.append(face(c), name, count)
        return chip
      }),
    )
    for (const button of sum.querySelectorAll<HTMLElement>('.tm-filter__b')) {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter))
    }

    // Las caras de cada fila, y qué filas se ven.
    const heads = others()
    let shown = 0
    for (const row of rows) {
      const mark = parseQuestMark(row.dataset.q!)
      const quest = row.querySelector('.lq__t')?.textContent ?? ''
      let stack = row.querySelector<HTMLButtonElement>('.tm-stack')
      if (!stack) {
        stack = make('button', 'tm-stack')
        stack.type = 'button'
        stack.setAttribute('aria-haspopup', 'dialog')
        stack.setAttribute('aria-expanded', 'false')
        const opener = stack
        stack.addEventListener('click', () => openPop(opener, mark, quest))
        ;(row.querySelector('.lq__txt') ?? row).append(stack)
      }
      const doneN = heads.filter((c) => did(c, mark)).length
      const visible = heads.slice(0, 3).map((c) => {
        const wrap = make('span', did(c, mark) ? 'tm-stack__h is-done' : 'tm-stack__h')
        wrap.append(face(c))
        return wrap
      })
      const rest = heads.length - visible.length
      const nodes: Node[] = [...visible]
      if (rest > 0) nodes.push(make('span', 'tm-stack__more', s.more(rest)))
      nodes.push(make('span', 'tm-stack__n', s.stackCount(doneN, heads.length)))
      stack.replaceChildren(...nodes)
      stack.dataset.state = doneN === heads.length ? 'all' : doneN === 0 ? 'none' : 'some'
      stack.setAttribute('aria-label', s.stackLabel(doneN, heads.length))

      const everyoneDid = roster.every((c) => did(c, mark))
      const show = filter === 'all' || (filter === 'everyone' ? everyoneDid : !everyoneDid)
      row.hidden = !show
      if (show) shown += 1
    }
    const empty = list.nextElementSibling
    if (empty instanceof HTMLElement && empty.classList.contains('tm-empty')) {
      empty.hidden = shown > 0
      empty.textContent = filter === 'missing' ? s.emptyMissing : s.emptyEveryone
    }
  }

  /** Un número por lista, para encontrar su resumen sin depender de dónde esté. */
  const order = new WeakMap<HTMLElement, string>()
  let counter = 0
  function indexOf(list: HTMLElement) {
    let id = order.get(list)
    if (!id) {
      id = String((counter += 1))
      order.set(list, id)
    }
    return id
  }

  // ---------- pintar y desmontar ----------
  const teardown = () => {
    closePop(false)
    setWholeTeam(null)
    guide.stop()
    // Nada que esperar: la guía suelta el sitio que guardaba para las caras (mode-script.ts).
    delete document.documentElement.dataset.team
    for (const node of document.querySelectorAll('[data-tm]')) node.remove()
    for (const row of document.querySelectorAll<HTMLElement>('li.lq__item[hidden]')) {
      row.hidden = false
    }
    for (const list of document.querySelectorAll<HTMLElement>('.lq__list[data-tm-filter]')) {
      delete list.dataset.tmFilter
    }
  }

  function render() {
    const state = data.state()
    if (state === 'alone' || state === 'lost') return teardown()
    // Lo de los demás aún se lee: la página de un logro espera.
    if (state === 'waiting') return setWholeTeam(undefined)
    guide.paint()
    setWholeTeam(whole)
    for (const list of document.querySelectorAll<HTMLElement>('.lq__list')) paintList(list)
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
