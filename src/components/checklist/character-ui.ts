// «Progreso de [personaje]» en la cabecera de una checklist o de las almas (PREM-1; DESIGN.md,
// Character switcher), y junto a «Tus Dofus» en el planificador (UX-16). Lo cargan
// progress-ui.ts, souls-ui.ts y planner-island.ts, que ya van con import(). Lee los
// personajes de `ta-web:character`, que solo existe con sesión, y solo se pinta con dos o más:
// sin cuenta, o con un personaje, la cabecera queda como la sirvió el servidor (ISR).
//
// No cambia de personaje: lo pide con PICK_CHARACTER_EVENT al menú de la cuenta, que es quien
// sincroniza; cuando termina, `ta-web:character` cambia y llega aquí como `storage`.
import {
  activeCharacter,
  readCharacters,
  type Character,
  type Characters,
  PICK_CHARACTER_EVENT,
} from '@/lib/checklists/progress/character'

import { characterGroups, hasSearch, readRecent } from '@/lib/checklists/progress/character-list'
import { characterListStrings as ls } from '@/lib/checklists/progress/character-list-strings'

import { safeStorage } from './progress-shared'
import { progressStrings } from './progress-strings'

const s = progressStrings.character

const LOCK =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>'
const CHEVRON =
  '<svg class="ck-chip__c" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 6l4 4 4-4"/></svg>'
const TICK =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
const FIND =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>'
const USER =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/></svg>'

export interface CharacterUi {
  /** El personaje activo si sin Premium no guarda progreso; si se puede marcar, `undefined`. */
  locked(): Character | undefined
  /** El personaje en el que sí se puede marcar, para «Cambiar a …». */
  writable(): Character | undefined
  /** Pide cambiar a ese personaje. `false` si nadie lo atendió (la sesión caducó). */
  pick(id: string): boolean
  /** Vuelve a leer los personajes y repinta. `true` si cambió el activo. */
  refresh(): boolean
  destroy(): void
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, html = '') {
  const node = document.createElement(tag)
  node.className = className
  if (html) node.innerHTML = html
  return node
}

/** La cara de un personaje: su cabeza o, sin clase, su inicial. */
function face(character: Character, className: string): HTMLElement {
  const span = el('span', className)
  if (character.head) {
    const img = document.createElement('img')
    img.src = character.head
    img.alt = ''
    img.width = 64
    img.height = 64
    img.decoding = 'async'
    span.append(img)
  } else {
    span.textContent = character.name.slice(0, 1).toUpperCase()
  }
  return span
}

export function startCharacterUi({
  onUnhandled,
  host = document.querySelector<HTMLElement>('.ck-head > div'),
}: {
  onUnhandled: () => void
  /** Dónde va «Progreso de»: la cabecera de la checklist, o la del planificador (UX-16). */
  host?: HTMLElement | null
}): CharacterUi {
  let characters: Characters | null = readCharacters(safeStorage)
  let root: HTMLElement | null = null
  let chip: HTMLButtonElement | null = null
  let pop: HTMLElement | null = null
  let search: HTMLInputElement | null = null

  const many = () => (characters?.list.length ?? 0) > 1

  function setOpen(open: boolean, focus = false) {
    if (!chip || !pop || !search) return
    // Cada vez se abre entera, sin lo que se buscó antes.
    if (open && search.value) {
      search.value = ''
      options()
    }
    pop.hidden = !open
    chip.setAttribute('aria-expanded', String(open))
    if (open) pop.querySelector<HTMLElement>('[aria-checked="true"]')?.focus()
    else if (focus) chip.focus()
  }

  function option(character: Character, stop: boolean): HTMLElement {
    const on = character.id === characters?.active
    const button = el('button', 'ck-who-opt')
    button.type = 'button'
    button.setAttribute('role', 'radio')
    button.setAttribute('aria-checked', String(on))
    button.tabIndex = stop ? 0 : -1
    button.dataset.character = character.id
    const text = el('span', 'ck-who-opt__x')
    const name = document.createElement('b')
    name.textContent = character.name
    name.title = character.name
    text.append(name)
    if (character.server) {
      const server = document.createElement('small')
      server.textContent = character.server
      text.append(server)
    }
    button.append(face(character, 'ck-who-opt__face'), text)
    if (character.readOnly) {
      const lock = el('span', 'ck-who-opt__lock', LOCK)
      const tip = el('span', 'ck-who-tip ck-who-tip--left')
      tip.setAttribute('role', 'tooltip')
      tip.id = `ck-who-opt-tip-${character.id}`
      tip.textContent = s.lockedRow
      lock.append(tip)
      button.setAttribute('aria-describedby', tip.id)
      button.append(lock)
    }
    button.append(el('span', 'ck-who-opt__tick', TICK))
    return button
  }

  /** La lista: con cinco o más personajes, con buscador y los últimos usados arriba. */
  function options() {
    if (!characters || !pop || !search) return
    const long = hasSearch(characters)
    if (!long) search.value = ''
    search.parentElement!.hidden = !long
    const list = pop.querySelector<HTMLElement>('.ck-who__list')!
    list.toggleAttribute('data-long', long)
    const groups = characterGroups(characters, readRecent(safeStorage), search.value)
    const shown = groups.flatMap((group) => group.list)
    // El tabulador entra por el activo o, si el buscador lo dejó fuera, por el primero.
    const stop = shown.find((c) => c.id === characters?.active) ?? shown[0]
    list.replaceChildren(
      ...groups.flatMap((group) => {
        const rows = group.list.map((c) => option(c, c === stop))
        if (!group.title) return rows
        const title = el('p', 'who-group')
        title.textContent = ls[group.title]
        return [title, ...rows]
      }),
    )
    if (shown.length === 0) {
      const none = el('p', 'who-none')
      none.setAttribute('role', 'status')
      none.textContent = ls.none(search.value.trim())
      list.append(none)
    }
  }

  function build(): HTMLElement {
    const box = el('div', 'ck-who')
    const label = el('span', 'ck-who__l')
    label.id = 'ck-who-l'
    label.textContent = s.label
    const pick = el('div', 'ck-who__pick')
    chip = el('button', 'ck-chip')
    chip.type = 'button'
    chip.setAttribute('aria-haspopup', 'dialog')
    chip.setAttribute('aria-expanded', 'false')
    chip.setAttribute('aria-controls', 'ck-who-pop')
    chip.setAttribute('aria-describedby', 'ck-who-l')
    const lock = el('span', 'ck-who-lock')
    lock.dataset.ckWhoLock = ''
    pop = el('div', 'ck-who__pop')
    pop.id = 'ck-who-pop'
    pop.setAttribute('role', 'dialog')
    pop.setAttribute('aria-labelledby', 'ck-who-h')
    pop.hidden = true
    const title = el('p', 'ck-who__h')
    title.id = 'ck-who-h'
    title.textContent = s.pick
    const field = el('label', 'who-find', FIND)
    const hint = el('span', 'sr-only')
    hint.textContent = ls.search
    search = el('input', '')
    search.type = 'search'
    search.placeholder = ls.searchHint
    search.autocomplete = 'off'
    search.addEventListener('input', options)
    field.prepend(hint)
    field.append(search)
    const list = el('div', 'ck-who__list')
    list.setAttribute('role', 'radiogroup')
    list.setAttribute('aria-labelledby', 'ck-who-h')
    const manage = el('a', 'ck-who__more', USER)
    manage.setAttribute('href', '/cuenta/personaje')
    manage.append(ls.manage)
    pop.append(title, field, list, el('hr', 'ck-who__rule'), manage)
    pick.append(chip, lock, pop)
    box.append(label, pick)
    return box
  }

  function paint() {
    if (!host) return
    const active = activeCharacter(characters)
    if (!many() || !active) {
      root?.remove()
      root = chip = pop = search = null
      document.documentElement.removeAttribute('data-ck-ro')
      return
    }
    if (!root) {
      root = build()
      host.append(root)
    }
    const name = el('span', 'ck-chip__n')
    name.textContent = active.name
    name.title = active.name
    chip!.replaceChildren(face(active, 'ck-chip__face'), name)
    chip!.insertAdjacentHTML('beforeend', CHEVRON)
    const lock = root.querySelector<HTMLElement>('[data-ck-who-lock]')!
    lock.replaceChildren()
    lock.hidden = !active.readOnly
    if (active.readOnly) {
      const button = el('button', 'ck-who-lock__b', LOCK)
      button.type = 'button'
      button.setAttribute('aria-label', s.locked(active.name))
      const tip = el('span', 'ck-who-tip')
      tip.setAttribute('aria-hidden', 'true')
      tip.textContent = s.locked(active.name)
      lock.append(button, tip)
    }
    options()
    // Las casillas se apagan (checklist.css) pero siguen atendiendo: tocarlas dice por qué.
    document.documentElement.toggleAttribute('data-ck-ro', active.readOnly)
  }

  function pick(id: string): boolean {
    const event = new CustomEvent(PICK_CHARACTER_EVENT, { detail: { id }, cancelable: true })
    const handled = !window.dispatchEvent(event)
    if (!handled) onUnhandled()
    return handled
  }

  function onClick(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null
    if (!target || !root) return
    if (chip?.contains(target)) return setOpen(pop?.hidden === true)
    const option = target.closest<HTMLElement>('.ck-who-opt')
    if (option && pop?.contains(option)) {
      setOpen(false, true)
      if (option.getAttribute('aria-checked') !== 'true') pick(option.dataset.character ?? '')
      return
    }
    if (pop && !pop.hidden && !root.contains(target)) setOpen(false)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (!pop || pop.hidden) return
    if (event.key === 'Escape') {
      event.stopPropagation()
      // Primero borra lo escrito en el buscador; sin nada escrito, cierra.
      if (event.target !== search || !search?.value) return setOpen(false, true)
      event.preventDefault()
      search.value = ''
      return options()
    }
    if (event.target === search && event.key === 'ArrowDown') {
      event.preventDefault()
      return pop.querySelector<HTMLElement>('.ck-who-opt')?.focus()
    }
    const option = (event.target as Element | null)?.closest?.<HTMLElement>('.ck-who-opt')
    if (!option || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const all = [...pop.querySelectorAll<HTMLElement>('.ck-who-opt')]
    const at = all.indexOf(option)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? all.length - 1
          : (at + (event.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length
    all[next]?.focus()
  }

  document.addEventListener('click', onClick)
  document.addEventListener('keydown', onKeyDown)
  paint()

  return {
    locked: () => {
      const active = activeCharacter(characters)
      return active?.readOnly ? active : undefined
    },
    writable: () => characters?.list.find((c) => !c.readOnly),
    pick,
    refresh() {
      const before = characters?.active
      characters = readCharacters(safeStorage)
      paint()
      return characters?.active !== before
    },
    destroy() {
      document.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKeyDown)
      root?.remove()
      document.documentElement.removeAttribute('data-ck-ro')
    },
  }
}
