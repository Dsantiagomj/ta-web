// La isla de «Mi equipo» (PREM-9, DESIGN.md, Team): qué hicieron tus otros personajes en las
// páginas que ya listan misiones. Como quest-done-island.ts, solo la pide AccountButton con
// sesión Premium (el presupuesto de JavaScript de las guías está al límite) y es DOM sin React.
// Con un solo personaje no pinta nada.
//
// - La guía de una misión: bajo «Hecha», en la tarjeta del final (`.qd[data-qdone]`), una fila
//   con un botón por personaje.
// - Logros y guías de Dofus: sobre cada lista (`.lq__list`) un resumen por personaje y un
//   filtro, y al final de cada fila (`li.lq__item[data-q]`) las caras de los demás, que abren un
//   menú (una hoja desde abajo en el móvil) para marcar por personaje o para todos.
//
// El personaje activo sigue con su control de QUEST-1..3 y su progreso del navegador: aquí solo
// se lee, con la misma regla de «hecha» (`isQuestDone`). Los demás vienen de `GET /api/equipo`
// y se escriben con `POST /api/progress { profile, entries }`: la entrada de una misión hecha
// o desmarcada es la de `markQuest`, la misma que envía la sincronización.

import {
  activeCharacter,
  CHARACTER_KEY,
  readCharacters,
  type Character,
} from '@/lib/checklists/progress/character'
import { isQuestDone, markQuest } from '@/lib/checklists/progress/quest-done'
import {
  emptyProgress,
  onProgressWrite,
  PROGRESS_KEY,
  readProgress,
  type Progress,
} from '@/lib/checklists/progress/store'
import { toEntries, type SyncEntry } from '@/lib/progress-sync/entries'

import './team.css'
import { teamStrings as s } from './team-strings'

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>'
const TOAST_MS = 5000
/** Lo que el servidor deja en la página y la isla lee. */
const MARKED = '.qd[data-qdone], li.lq__item[data-q]'
/** Misiones por petición: el máximo de `GET /api/equipo`. */
const CHUNK = 200
/** Desde cuántos personajes el resumen esconde los nombres en el móvil. */
const MANY = 6
const SHEET_QUERY = '(min-width: 40rem)'
const EXIT_MS = 220

type Filter = 'all' | 'missing' | 'everyone'

/** Las misiones de un `data-q`: «12 34» (una fila de alternativas). */
const idsOf = (value: string) =>
  value
    .split(' ')
    .map(Number)
    .filter((id) => Number.isInteger(id))

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  node.className = className
  node.dataset.tm = ''
  if (text !== undefined) node.textContent = text
  return node
}

/** La cabeza de un personaje: su imagen, o su inicial si su clase no tiene cabeza. */
function face(c: Character): HTMLElement {
  if (c.head) {
    const img = document.createElement('img')
    img.className = 'tm-face'
    img.src = c.head
    img.alt = ''
    img.width = 64
    img.height = 64
    return img
  }
  const initial = document.createElement('span')
  initial.className = 'tm-face tm-face--initial'
  initial.textContent = c.name.slice(0, 1).toUpperCase()
  return initial
}

/** La misión de una entrada para otro personaje: la de `markQuest`, la que envía la sincronización. */
function questEntries(change: number[], on: boolean, now: number): SyncEntry[] {
  let progress = emptyProgress()
  // Para desmarcar hace falta que exista: así `markQuest` deja la marca de borrado con la hora.
  if (!on) progress = change.reduce((p, id) => markQuest(p, id, true, now - 1), progress)
  return toEntries(change.reduce((p, id) => markQuest(p, id, on, now), progress))
}

type Outcome = 'ok' | 'readonly' | 'failed'

async function post(profile: string, entries: SyncEntry[]): Promise<Outcome> {
  try {
    const response = await fetch('/api/progress', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, entries }),
      cache: 'no-store',
    })
    if (response.ok) return 'ok'
    if (response.status === 403) {
      const body = (await response.json().catch(() => null)) as { error?: unknown } | null
      if (body?.error === 'profile_read_only') return 'readonly'
    }
  } catch {
    // Sin red: el cambio se deshace y se dice.
  }
  return 'failed'
}

/** Lo que hizo cada personaje de las misiones dadas, o `null` si el servidor no lo da. */
async function load(all: number[]): Promise<Map<string, Set<number>> | null> {
  const team = new Map<string, Set<number>>()
  try {
    for (let from = 0; from < all.length; from += CHUNK) {
      const q = all.slice(from, from + CHUNK).join(',')
      const response = await fetch(`/api/equipo?q=${q}`, {
        credentials: 'include',
        cache: 'no-store',
      })
      if (!response.ok) return null
      const body = (await response.json()) as { profiles?: unknown }
      if (!Array.isArray(body.profiles)) return null
      for (const profile of body.profiles as { id?: unknown; done?: unknown }[]) {
        if (typeof profile.id !== 'string' || !Array.isArray(profile.done)) continue
        const set = team.get(profile.id) ?? new Set<number>()
        for (const id of profile.done) if (Number.isInteger(Number(id))) set.add(Number(id))
        team.set(profile.id, set)
      }
    }
  } catch {
    return null
  }
  return team
}

let started = false

/**
 * Arranca la isla una vez por pestaña; sin localStorage no hay personajes que leer. Devuelve
 * cómo pararla (los tests; la página la deja puesta).
 */
export function startTeam(): () => void {
  if (started) return () => {}
  let storage: Storage
  try {
    storage = window.localStorage
  } catch {
    return () => {}
  }
  started = true

  let progress: Progress = readProgress(storage)
  let characters = readCharacters(storage)
  /** Lo que hizo cada personaje (los demás; el activo se lee del navegador). */
  let team = new Map<string, Set<number>>()
  /** Si `team` cubre las misiones de la página de ahora. */
  let ready = false
  let pageKey = ''
  let activeKey = ''
  let ticket = 0

  const me = () => activeCharacter(characters)
  const others = () =>
    characters ? characters.list.filter((c) => c.id !== characters!.active) : []
  const mine = (list: number[]) => list.some((id) => isQuestDone(progress, id))
  const did = (c: Character, list: number[]) => list.some((id) => team.get(c.id)?.has(id))

  // ---------- el aviso de abajo, con «Deshacer» ----------
  const toast = make('p', 'toast qd-toast tm-toast')
  toast.setAttribute('role', 'status')
  let timer: ReturnType<typeof setTimeout> | undefined
  const say = (text: string, undo?: () => void) => {
    // Un solo aviso a la vez: el de la isla de misiones hechas, si sigue abierto, se va.
    for (const other of document.querySelectorAll('.qd-toast[data-visible]')) {
      if (other !== toast) other.removeAttribute('data-visible')
    }
    if (!toast.isConnected) document.body.append(toast)
    toast.textContent = text
    if (undo) {
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'qd-toast__act'
      button.textContent = s.undo
      button.addEventListener('click', () => {
        toast.removeAttribute('data-visible')
        undo()
      })
      toast.append(' ', button)
    }
    toast.setAttribute('data-visible', '')
    clearTimeout(timer)
    timer = setTimeout(() => toast.removeAttribute('data-visible'), TOAST_MS)
  }

  // ---------- escribir para otro personaje ----------
  interface Target {
    c: Character
    ids: number[]
    on: boolean
  }

  const setDone = (c: Character, ids: number[], on: boolean) => {
    const set = team.get(c.id) ?? new Set<number>()
    for (const id of ids) {
      if (on) set.add(id)
      else set.delete(id)
    }
    team.set(c.id, set)
  }

  /**
   * Marca o desmarca para varios personajes a la vez: la página cambia ya, cada uno se guarda
   * con su petición, y el que falla vuelve a como estaba y se dice. Una fila de alternativas
   * se marca con su primera misión y se desmarca con todas las que estén hechas.
   */
  const change = async (targets: Target[], quest: string): Promise<void> => {
    // Una lectura que salió antes de este cambio traería lo de antes y lo desharía en pantalla.
    ticket += 1
    for (const t of targets) setDone(t.c, t.ids, t.on)
    render()
    const now = Date.now()
    const outcomes = await Promise.all(
      targets.map((t) => post(t.c.id, questEntries(t.ids, t.on, now))),
    )
    const saved: Target[] = []
    let failure: { c: Character; outcome: Outcome } | null = null
    for (const [index, t] of targets.entries()) {
      const outcome = outcomes[index]!
      if (outcome === 'ok') {
        saved.push(t)
        continue
      }
      setDone(t.c, t.ids, !t.on)
      failure ??= { c: t.c, outcome }
    }
    render()
    if (failure) {
      const { c, outcome } = failure as { c: Character; outcome: Outcome }
      say(outcome === 'readonly' ? s.readOnly(c.name) : s.failed(c.name))
      return
    }
    const first = saved[0]
    if (!first) return
    const who = saved.length === 1 ? first.c.name : s.everyoneElse
    const done = (on: boolean) => (on ? s.toastDone : s.toastUndone)(quest, who)
    say(
      done(first.on),
      () =>
        void change(
          saved.map((t) => ({ ...t, on: !t.on })),
          quest,
        ),
    )
  }

  /** Los cambios que pide un personaje para esta fila: marcarla o desmarcarla. */
  const flip = (c: Character, list: number[]): Target => {
    const on = !did(c, list)
    return { c, on, ids: on ? list.slice(0, 1) : list.filter((id) => team.get(c.id)?.has(id)) }
  }

  /** «Marcar para todos» (los que faltan) o «Desmarcar a todos» (cuando ya la hicieron todos). */
  const everyone = (list: number[]): Target[] => {
    const missing = others().filter((c) => !did(c, list))
    return missing.length > 0
      ? missing.map((c) => ({ c, on: true, ids: list.slice(0, 1) }))
      : others().map((c) => flip(c, list))
  }

  // ---------- el menú de una fila ----------
  interface Popover {
    el: HTMLElement
    scrim: HTMLElement
    opener: HTMLElement
    list: number[]
    quest: string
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
    const { el, list, quest } = pop
    const heads = others()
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
        const check = document.createElement('span')
        check.className = 'qd__ck'
        check.innerHTML = CHECK
        button.append(face(c), name, check)
        button.addEventListener('click', () => {
          void change([flip(c, list)], quest)
        })
        rows.append(button)
      }
      const all = make('button', 'tm-pop__all')
      all.type = 'button'
      all.addEventListener('click', () => {
        void change(everyone(list), quest)
      })
      el.replaceChildren(title, rows, all)
    }
    const buttons = el.querySelectorAll<HTMLElement>('.tm-pop__pj')
    heads.forEach((c, index) => {
      const on = did(c, list)
      buttons[index]?.setAttribute('aria-pressed', String(on))
      buttons[index]?.setAttribute('aria-label', s.toggleLabel(c.name, on))
    })
    el.querySelector('.tm-pop__all')!.textContent = heads.every((c) => did(c, list))
      ? s.unmarkAll
      : s.markAll
  }

  const openPop = (opener: HTMLElement, list: number[], quest: string) => {
    closePop(false)
    const scrim = make('div', 'tm-scrim')
    scrim.addEventListener('click', () => closePop(true))
    const el = make('div', 'tm-pop')
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-label', s.popoverLabel(quest))
    document.body.append(scrim, el)
    pop = { el, scrim, opener, list, quest }
    opener.setAttribute('aria-expanded', 'true')
    fillPop()
    place()
    document.addEventListener('keydown', onKey)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    el.querySelector<HTMLElement>('.tm-pop__pj')?.focus()
  }

  // ---------- la guía de una misión: una fila bajo «Hecha» ----------
  const paintGuide = (box: HTMLElement) => {
    const id = Number(box.dataset.qdone)
    if (!Number.isInteger(id)) return
    // El botón vive en la tarjeta del final (propuesta D), fuera de la cabecera: el título es
    // el de la página.
    const quest =
      (box.closest('.qhead') ?? document).querySelector('.qhead__title')?.textContent ?? ''
    let row = box.querySelector<HTMLElement>(':scope > .tm-row')
    if (!row) {
      row = make('div', 'tm-row')
      const label = make('span', 'tm-row__lbl', s.others)
      label.id = 'tm-lbl'
      const group = make('div', 'tm-row__pjs')
      group.setAttribute('role', 'group')
      group.setAttribute('aria-labelledby', label.id)
      const all = make('button', 'tm-all hit-target')
      all.type = 'button'
      all.addEventListener('click', () => {
        const missing = others().filter((c) => !did(c, [id]))
        void change(
          missing.map((c) => ({ c, on: true, ids: [id] })),
          quest,
        )
      })
      row.append(label, group, all)
      box.append(row)
    }
    const group = row.querySelector<HTMLElement>('.tm-row__pjs')!
    group.replaceChildren(
      ...others().map((c) => {
        const on = did(c, [id])
        const button = make('button', 'tm-pj')
        button.type = 'button'
        button.setAttribute('aria-pressed', String(on))
        button.setAttribute('aria-label', s.toggleLabel(c.name, on))
        // Un nombre largo se corta con puntos suspensivos; el title lo lleva entero (UX-05).
        const name = make('span', 'tm-pj__n', c.name)
        name.title = c.name
        const check = make('span', 'tm-pj__ck')
        check.innerHTML = CHECK
        button.append(face(c), name, check)
        button.addEventListener('click', () => void change([flip(c, [id])], quest))
        return button
      }),
    )
    const all = row.querySelector<HTMLButtonElement>('.tm-all')!
    const missing = others().filter((c) => !did(c, [id]))
    all.hidden = missing.length < 2
    all.textContent = s.markAll
  }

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
      const empty = make('p', 'tm-empty')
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
          const ids = idsOf(row.dataset.q!)
          return c === active ? mine(ids) : did(c, ids)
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
      const ids = idsOf(row.dataset.q!)
      const quest = row.querySelector('.lq__t')?.textContent ?? ''
      let stack = row.querySelector<HTMLButtonElement>('.tm-stack')
      if (!stack) {
        stack = make('button', 'tm-stack')
        stack.type = 'button'
        stack.setAttribute('aria-haspopup', 'dialog')
        stack.setAttribute('aria-expanded', 'false')
        const opener = stack
        stack.addEventListener('click', () => {
          if (pop?.opener === opener) closePop(true)
          else openPop(opener, ids, quest)
        })
        ;(row.querySelector('.lq__txt') ?? row).append(stack)
      }
      const doneN = heads.filter((c) => did(c, ids)).length
      const visible = heads.slice(0, 3).map((c) => {
        const wrap = make('span', did(c, ids) ? 'tm-stack__h is-done' : 'tm-stack__h')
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

      const everyoneDid = mine(ids) && doneN === heads.length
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
    for (const node of document.querySelectorAll('[data-tm]')) {
      if (node !== toast) node.remove()
    }
    for (const row of document.querySelectorAll<HTMLElement>('li.lq__item[hidden]')) {
      row.hidden = false
    }
    for (const list of document.querySelectorAll<HTMLElement>('.lq__list[data-tm-filter]')) {
      delete list.dataset.tmFilter
    }
  }

  function render() {
    if (others().length === 0 || !ready) return
    for (const box of document.querySelectorAll<HTMLElement>('.qd[data-qdone]')) paintGuide(box)
    for (const list of document.querySelectorAll<HTMLElement>('.lq__list')) paintList(list)
    fillPop()
  }

  // ---------- lo que dice el servidor ----------
  /** Las misiones de la página, partidas en alternativas. */
  const pageIds = () => {
    const found = new Set<number>()
    for (const node of document.querySelectorAll<HTMLElement>(MARKED)) {
      for (const id of idsOf(node.dataset.qdone ?? node.dataset.q ?? '')) found.add(id)
    }
    return [...found].sort((a, b) => a - b)
  }

  /** Vuelve a leer lo que hizo el equipo cuando cambia la página o el personaje activo. */
  const sync = () => {
    if (others().length === 0) {
      ready = false
      pageKey = ''
      activeKey = ''
      teardown()
      return
    }
    const all = pageIds()
    if (all.length === 0) return
    const page = `${location.pathname}|${all.join(',')}`
    const active = characters?.active ?? ''
    if (page === pageKey && active === activeKey) {
      render()
      return
    }
    // Otra página: lo que había no cubre sus misiones. Otro personaje: lo que había sirve de
    // inicio y se vuelve a leer.
    if (page !== pageKey) ready = false
    pageKey = page
    activeKey = active
    // Con lo que ya se sabe, pinta ya (si cubre la página); la lectura nueva lo corrige.
    render()
    const current = (ticket += 1)
    void load(all).then((fresh) => {
      if (current !== ticket) return
      if (!fresh) {
        ready = false
        pageKey = ''
        activeKey = ''
        teardown()
        return
      }
      team = fresh
      ready = true
      render()
    })
  }

  sync()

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
      sync()
    })
  })
  observer.observe(document.body, { childList: true, subtree: true })

  // El control del personaje activo (y la sincronización, y otra pestaña) mueven sus cuentas.
  const reread = () => {
    progress = readProgress(storage)
    render()
  }
  const stopWrites = onProgressWrite(reread)
  const onStorage = (event: StorageEvent) => {
    if (event.key === PROGRESS_KEY || event.key === null) reread()
    if (event.key === CHARACTER_KEY || event.key === null) {
      closePop(false)
      characters = readCharacters(storage)
      // El nuevo activo trae su progreso al navegador: sus cuentas salen de ahí.
      progress = readProgress(storage)
      sync()
    }
  }
  window.addEventListener('storage', onStorage)

  return () => {
    observer.disconnect()
    stopWrites()
    window.removeEventListener('storage', onStorage)
    clearTimeout(timer)
    ticket += 1
    teardown()
    toast.remove()
    started = false
  }
}
