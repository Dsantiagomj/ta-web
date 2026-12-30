// El selector «¿Con quién juegas?» (S10 y S11; DESIGN.md, Who you play with): los personajes por
// servidor, en retratos, y abajo, en una guía, un solo botón que marca la misión con lo elegido. Junto a quien lo
// abre desde 48rem; en el móvil, una hoja desde abajo. Es DOM sin React, como el resto de la isla.
//
// Las reglas de la lista (buscar, los últimos, los servidores y desde cuándo se pliegan) son las del
// menú de la cuenta (character-list.ts, server-groups.ts); lo que cambia es el dibujo.

import type { Character, Characters } from '@/lib/checklists/progress/character'
import {
  characterGroups,
  foldsByServer,
  RECENT_KEPT,
} from '@/lib/checklists/progress/character-list'
import { characterListStrings } from '@/lib/checklists/progress/character-list-strings'
import { serverGroups } from '@/lib/checklists/progress/server-groups'
import { onServer, playsAsTeam } from '@/lib/checklists/progress/team-pick'

import { guideWhoStrings as s } from './guide-who-strings'
import { CHECK, face, make, makeButton } from './team-parts'

export interface PlayView {
  characters: Characters
  /** Con quién se juega: el id de un personaje, o `*Tal Kasha` para todo el equipo. */
  pick: string
  busy: boolean
  done(c: Character): boolean
  /** El botón de abajo; sin él, elegir a alguien es todo lo que hay que hacer. */
  foot?: { text: string; on: boolean; off: boolean }
  /** Cómo va cada uno, si es más que hecha o sin hacer: «12 de 56», bajo su nombre. */
  progress?: (who: Character[]) => string
}

/** Cómo se dice lo que hizo cada uno, donde no es una misión. */
export interface PlayTexts {
  tileLabel: (who: string, done: boolean) => string
  count: (done: number, total: number) => string
}

export interface PlaySelect {
  paint(): void
  close(): void
}

const WIDE = '(min-width: 48rem)'
/** Lo que tarda en irse (`--duration-base`). */
const LEAVE_MS = 220
/** Cuántas caras asoman en la fila de un servidor plegado, o forman la de «Todos». */
const PEEK = 4

const LENS =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M12.8 12.8 17 17"/></svg>'
const CHEVRON =
  '<svg class="fold__c" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>'

export function openPlaySelect(
  opener: HTMLElement,
  {
    view,
    recent,
    pick,
    mark,
    closed,
    texts = s,
  }: {
    /** Lo de ahora; `null` si la página ya no tiene nada que decir. */
    view: () => PlayView | null
    /** Los últimos con los que se jugó, el más reciente primero. */
    recent: () => string[]
    pick: (key: string) => void
    mark?: () => void
    closed: () => void
    texts?: PlayTexts
  },
): PlaySelect {
  const first = view()
  if (!first) {
    closed()
    return { paint() {}, close() {} }
  }
  const many = foldsByServer(first.characters)
  // Los de arriba se quedan en su sitio aunque se elija a otro.
  const last = [...new Set([first.pick, ...recent()])]

  const dialog = make('dialog', 'play')
  dialog.setAttribute('aria-labelledby', 'play-t')
  dialog.toggleAttribute('data-many', many)
  // El paisaje de la misión, el mismo de la cabecera, o el del Dofus.
  const land = document.querySelector('.zone-top, .dback__place')?.cloneNode(true)
  if (land instanceof HTMLElement) {
    land.className = 'play__land'
    land.querySelector('img')?.removeAttribute('fetchpriority')
  }
  const title = make('h2', 'play__title', s.title)
  title.id = 'play-t'
  const search = many ? searchBox() : null
  const list = make('div', 'play__list')
  const foot = makeButton('play__foot')
  if (mark) foot.addEventListener('click', mark)
  const box = make('div', 'play__box')
  box.append(
    ...(land ? [land] : []),
    title,
    ...(search ? [search.box] : []),
    list,
    ...(first.foot ? [foot] : []),
  )
  dialog.append(box)

  function searchBox() {
    const label = make('label', 'play__search')
    label.innerHTML = LENS
    const input = document.createElement('input')
    input.type = 'search'
    input.placeholder = characterListStrings.searchHint
    input.setAttribute('aria-label', characterListStrings.search)
    input.autocomplete = 'off'
    input.enterKeyHint = 'search'
    const status = make('span', 'sr-only')
    status.setAttribute('role', 'status')
    label.append(input)
    const wrap = make('div', 'play__top')
    wrap.append(label, status)
    input.addEventListener('input', () => {
      fill()
      list.scrollTop = 0
    })
    return { box: wrap, input, status }
  }

  // ---------- la lista ----------
  /** Un retrato: un personaje o, con el servidor delante, todos los suyos. */
  const tile = (key: string, who: Character[], where?: string) => {
    const button = makeButton('play__pj')
    button.dataset.pick = key
    const faces = make('span', 'play__face')
    const team = key.startsWith('*')
    faces.toggleAttribute('data-team', team)
    const check = make('i', '')
    check.innerHTML = CHECK
    faces.append(...who.slice(0, PEEK).map(face), check)
    const text = make('span', 'play__n', team ? s.everyone : who[0]!.name)
    if (where) text.append(make('small', '', where))
    else if (first.progress) text.append(make('small', 'play__p'))
    if (!team) button.title = who[0]!.name
    button.append(faces, text)
    button.addEventListener('click', () => pick(key))
    return button
  }

  const tiles = (server: string | null, shown: Character[], withTeam: boolean) => {
    const grid = make('div', 'play__pjs')
    const { list: all } = first.characters
    if (withTeam && playsAsTeam(all, server)) {
      grid.append(tile(`*${server}`, onServer(all, server)))
    }
    grid.append(...shown.map((c) => tile(c.id, [c])))
    return grid
  }

  /** «3 de 8 la hicieron», al lado del servidor. */
  const count = (server: string | null) => {
    const text = make('span', 'play__count')
    text.dataset.server = server ?? ''
    return text
  }

  let groups = 0
  const section = (heading: HTMLElement, grid: HTMLElement) => {
    const part = make('section', 'play__part')
    heading.id = `play-s${(groups += 1)}`
    grid.setAttribute('role', 'group')
    grid.setAttribute('aria-labelledby', heading.id)
    part.append(heading, grid)
    return part
  }

  const byServer = (shown: Character[], withTeam: boolean) =>
    serverGroups(shown, first.characters.active).map(({ server, list: mates }) => {
      const heading = make('h3', 'play__server')
      heading.append(make('b', '', server ?? s.noServer))
      if (mates.length > 1) heading.append(count(server))
      return section(heading, tiles(server, mates, withTeam))
    })

  /** Un servidor plegado; con un solo personaje, la fila es él. */
  const foldOf = (server: string | null, mates: Character[]) => {
    const peek = make('span', 'play__peek')
    peek.append(...mates.slice(0, PEEK).map(face))
    const name = make('b', '', server ?? s.noServer)
    if (mates.length === 1) {
      const row = makeButton('play__row')
      row.dataset.pick = mates[0]!.id
      row.append(name, make('span', 'play__count', mates[0]!.name), peek)
      row.addEventListener('click', () => pick(mates[0]!.id))
      return row
    }
    const fold = make('details', 'fold play__fold')
    fold.name = 'play'
    const summary = make('summary', 'fold__s play__row')
    summary.append(name, count(server), peek)
    summary.insertAdjacentHTML('beforeend', CHEVRON)
    const grid = tiles(server, mates, true)
    grid.setAttribute('role', 'group')
    grid.setAttribute('aria-label', server ?? s.noServer)
    fold.append(summary, grid)
    fold.addEventListener('toggle', () => fold.open && toTop(fold))
    return fold
  }

  const recents = () => {
    const { list: all } = first.characters
    const heading = make('h3', 'play__server')
    heading.append(make('b', '', s.recent))
    const grid = make('div', 'play__pjs play__pjs--recent')
    for (const key of last) {
      if (grid.childElementCount === RECENT_KEPT) break
      const server = key.startsWith('*') ? key.slice(1) : null
      if (server) {
        if (playsAsTeam(all, server)) grid.append(tile(key, onServer(all, server), server))
        continue
      }
      const c = all.find((one) => one.id === key)
      if (c) grid.append(tile(key, [c], c.server ?? s.noServer))
    }
    return section(heading, grid)
  }

  /** El servidor que se abre sube al principio, cuando él y el que se cierra dejan de moverse. */
  const toTop = (fold: HTMLDetailsElement) => {
    let quiet: ReturnType<typeof setTimeout> | undefined
    const sizes = new ResizeObserver(() => {
      clearTimeout(quiet)
      quiet = setTimeout(() => {
        sizes.disconnect()
        if (fold.open) list.scrollTo({ top: fold.offsetTop })
      }, 50)
    })
    for (const each of list.querySelectorAll('details')) sizes.observe(each)
  }

  const fill = () => {
    const { characters } = first
    const query = search?.input.value.trim() ?? ''
    if (query) {
      const found = characterGroups(characters, [], query).flatMap((group) => group.list)
      search!.status.textContent = found.length ? s.found(found.length) : ''
      if (found.length) {
        const results = make('div', 'play__found')
        results.append(...byServer(found, false))
        list.replaceChildren(results)
      } else {
        const none = make('p', 'empty', characterListStrings.none(query))
        none.setAttribute('role', 'status')
        list.replaceChildren(none)
      }
    } else if (many) {
      search!.status.textContent = ''
      const folds = serverGroups(characters.list, characters.active)
      list.replaceChildren(recents(), ...folds.map((group) => foldOf(group.server, group.list)))
    } else {
      list.replaceChildren(...byServer(characters.list, true))
    }
    paint()
  }

  // ---------- los estados, cada vez que algo cambia ----------
  function paint() {
    const at = view()
    if (!at) return close()
    const { list: all } = at.characters
    for (const node of list.querySelectorAll<HTMLElement>('[data-pick]')) {
      const key = node.dataset.pick!
      const server = key.startsWith('*') ? key.slice(1) : null
      const who = server ? onServer(all, server) : all.filter((c) => c.id === key)
      if (who.length === 0) continue
      const done = who.every((c) => at.done(c))
      const on = key === at.pick
      node.setAttribute('aria-pressed', String(on))
      node.toggleAttribute('data-done', done)
      const state = at.progress?.(who)
      const label = (name: string) => (state ? `${name}, ${state}` : texts.tileLabel(name, done))
      node.setAttribute('aria-label', label(server ? s.teamLabel(server) : who[0]!.name))
      const under = node.querySelector('.play__p')
      if (under) under.textContent = state ?? ''
      if (node.matches('.play__row')) {
        node.querySelector('.play__count')!.textContent = label(who[0]!.name)
      }
    }
    // Con muchos, el tabulador para una vez en cada grupo; dentro se va con las flechas.
    for (const grid of list.querySelectorAll('.play__pjs')) {
      const own = [...grid.querySelectorAll<HTMLElement>('.play__pj')]
      const stop = own.find((one) => one.getAttribute('aria-pressed') === 'true') ?? own[0]
      for (const one of own) one.tabIndex = !many || one === stop ? 0 : -1
    }
    for (const node of list.querySelectorAll<HTMLElement>('.play__count[data-server]')) {
      const mates = onServer(all, node.dataset.server || null)
      node.textContent = texts.count(mates.filter((c) => at.done(c)).length, mates.length)
    }
    list.setAttribute('aria-busy', String(at.busy))
    if (at.foot) {
      foot.disabled = at.foot.off
      foot.setAttribute('aria-pressed', String(at.foot.on))
    }
    if (at.foot && foot.dataset.text !== at.foot.text) {
      foot.dataset.text = at.foot.text
      foot.innerHTML = `<span class="qd__ck" aria-hidden="true">${CHECK}</span>`
      foot.append(at.foot.text)
    }
    place()
  }

  // ---------- el teclado ----------
  dialog.addEventListener('keydown', (event) => {
    const { key } = event
    const inSearch = search !== null && event.target === search.input
    if (key === 'Escape' && search?.input.value) {
      // Aquí Escape deshace un paso: primero, lo escrito.
      event.preventDefault()
      search.input.value = ''
      fill()
      search.input.focus()
      return
    }
    // Los de un servidor plegado no reciben el foco.
    const all = [...list.querySelectorAll<HTMLElement>('[data-pick]')].filter(
      (node) => !node.closest('details:not([open])'),
    )
    if (inSearch) {
      if (key === 'ArrowDown') all[0]?.focus()
      else if (key === 'Enter' && search.input.value.trim()) all[0]?.click()
      else return
      event.preventDefault()
      return
    }
    const at = all.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    const side = { ArrowRight: 1, ArrowLeft: -1 }[key]
    const row = { ArrowDown: 1, ArrowUp: -1 }[key]
    if (!side && !row) return
    event.preventDefault()
    if (side) return all[(at + side + all.length) % all.length]!.focus()
    nearest(all, all[at]!, row!)?.focus()
  })

  /** Arriba y abajo: el retrato más cercano de la fila de al lado. */
  const nearest = (all: HTMLElement[], from: HTMLElement, way: number) => {
    const { top, left } = from.getBoundingClientRect()
    const beyond = all
      .map((node) => ({ node, box: node.getBoundingClientRect() }))
      .filter(({ box: at }) => (at.top - top) * way > 8)
    const line = way > 0 ? Math.min : Math.max
    const next = line(...beyond.map(({ box: at }) => at.top))
    return beyond
      .filter(({ box: at }) => Math.abs(at.top - next) < 4)
      .sort((a, b) => Math.abs(a.box.left - left) - Math.abs(b.box.left - left))[0]?.node
  }

  // ---------- abrir, colocar y cerrar ----------
  /** Junto a quien lo abre; sin sitio debajo, encima, y si no, donde quepa. */
  const place = () => {
    if (!matchMedia(WIDE).matches) return
    const from = opener.getBoundingClientRect()
    const { offsetHeight: high, offsetWidth: wide } = dialog
    const gap = 8
    const edge = 12
    const below = from.bottom + gap
    const above = from.top - gap - high
    const top =
      below + high < innerHeight - edge
        ? below
        : above > edge
          ? above
          : Math.max(edge, innerHeight - high - edge)
    const left = Math.max(edge, Math.min(from.left - 16, innerWidth - wide - edge))
    dialog.style.setProperty('--play-x', `${Math.round(left)}px`)
    dialog.style.setProperty('--play-y', `${Math.round(top)}px`)
  }
  const onScroll = (event: Event) => {
    if (!(event.target instanceof Node && dialog.contains(event.target))) place()
  }

  function close() {
    if (dialog.open) dialog.close()
  }
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close()
  })
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize', place)
    window.removeEventListener('scroll', onScroll, true)
    closed()
    // Se queda mientras sale animado.
    setTimeout(() => dialog.remove(), LEAVE_MS)
  })

  document.body.append(dialog)
  fill()
  dialog.showModal()
  place()
  window.addEventListener('resize', place)
  window.addEventListener('scroll', onScroll, true)
  // En el elegido, no en el buscador: en el móvil abriría el teclado encima de la lista.
  list.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true })

  return { paint, close }
}
