// «Juegas con …»: el botón con las caras y lo que pasa al elegir a otro (DESIGN.md, Who you play
// with). Lo comparten la guía de una misión (guide-who.ts) y los logros (metalogros-progress.ts):
// se juega con el personaje activo de toda la web o, en un servidor multicuenta, con todos los que
// tiene ahí.

import { showToast } from '@/components/ui/toast'
import type { StorageLike } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  PICK_CHARACTER_EVENT,
  type Character,
  type Characters,
} from '@/lib/checklists/progress/character'
import { noteRecent, readRecent } from '@/lib/checklists/progress/character-list'
import { onServer, pickedTeam, teamKey } from '@/lib/checklists/progress/team-pick'

import './guide-who.css'
import { guideWhoStrings as s } from './guide-who-strings'
import { face, make, makeButton } from './team-parts'
import { teamStrings } from './team-strings'

/** Hasta cuántos se ven todos. */
export const FEW = 8
/** Con más, las caras del botón: el activo y tres más, o cinco del equipo. */
const HEAD_ONE = 4
const HEAD_TEAM = 5

const CHEVRON =
  '<svg class="play-now__c" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>'

export interface Player {
  characters: Characters
  active: Character
  /** El servidor del equipo, si se juega con todos. */
  team: string | null
  /** Los del servidor del activo, él incluido. */
  mates: Character[]
}

export function playerNow(storage: StorageLike, characters: Characters | null): Player | null {
  const active = activeCharacter(characters)
  if (!characters || !active) return null
  return {
    characters,
    active,
    team: pickedTeam(storage, characters),
    mates: onServer(characters.list, active.server),
  }
}

/** Cómo se apunta con quién se juega: el id del personaje, o `*Tal Kasha` para todo el equipo. */
export const playerKey = ({ team, active }: Player) => (team ? teamKey(team) : active.id)

export interface PlayPicker {
  /** A quién se está cambiando, hasta que la cuenta contesta. */
  readonly pending: string | null
  pick(key: string): void
}

/** Cambia con quién se juega. `changed`, cada vez que hay algo que repintar. */
export function playPicker(
  storage: StorageLike,
  characters: () => Characters | null,
  changed: () => void,
): PlayPicker {
  let pending: string | null = null
  return {
    get pending() {
      return pending
    },
    pick(key) {
      const at = playerNow(storage, characters())
      if (!at || pending || key === playerKey(at)) return
      const server = key.startsWith('*') ? key.slice(1) : null
      // El equipo de otro servidor trae a la web al último de ellos con el que se jugó.
      const there = server ? onServer(at.characters.list, server) : []
      const next = !server
        ? key
        : server === at.active.server
          ? at.active.id
          : (readRecent(storage).find((id) => there.some((c) => c.id === id)) ?? there[0]?.id)
      if (!next) return
      if (next === at.active.id) {
        noteRecent(storage, key, playerKey(at))
        return changed()
      }
      pending = key
      changed()
      const done = () => {
        pending = null
        // El equipo se apunta con el cambio ya hecho: si falla, se sigue como se estaba.
        if (server && characters()?.active === next) noteRecent(storage, key, next)
        changed()
      }
      const event = new CustomEvent(PICK_CHARACTER_EVENT, {
        detail: { id: next, done },
        cancelable: true,
      })
      // Lo cambia el menú de la cuenta, que es quien sincroniza; sin él, la sesión caducó.
      if (!window.dispatchEvent(event)) return
      done()
      showToast(s.unpicked)
    },
  }
}

/** Un botón que abre el selector (`open`, con openPlaySelect). */
export function playOpener(className: string, open: (button: HTMLButtonElement) => void) {
  const button = makeButton(className)
  button.setAttribute('aria-haspopup', 'dialog')
  button.setAttribute('aria-expanded', 'false')
  button.addEventListener('click', () => open(button))
  return button
}

/** El botón: las caras (con su aro verde quien ya lo hizo), quién y cómo va. */
export function paintPlayNow(
  button: HTMLElement,
  { active, team, mates }: Player,
  {
    done,
    missing,
    main,
    note,
    label,
    stamp,
  }: {
    done: (c: Character) => boolean
    /** A quién le falta: con muchos, son las caras que se ven. */
    missing: Character[]
    main: string
    note: string | Node
    label: string
    /** Lo último que se le pone a cada cara. */
    stamp?: (wrap: HTMLElement, c: Character) => void
  },
): void {
  const on = missing.length === 0
  const few = mates.length <= FEW
  const pool = !team || on ? mates : missing
  const heads = few
    ? mates
    : team
      ? pool.slice(0, HEAD_TEAM)
      : [active, ...mates.filter((c) => c !== active)].slice(0, HEAD_ONE)
  const faces = make('span', 'play-now__f')
  // Las caras se montan a propósito.
  faces.dataset.layoutLintIgnore = ''
  faces.append(
    ...heads.map((c) => {
      const wrap = make('span', 'play-now__h')
      wrap.toggleAttribute('data-done', done(c))
      wrap.toggleAttribute('data-you', !team && c === active)
      stamp?.(wrap, c)
      wrap.append(face(c))
      return wrap
    }),
  )
  const rest = few ? 0 : pool.length - heads.length
  if (rest > 0) faces.append(make('span', 'play-now__more', teamStrings.more(rest)))
  const text = make('span', 'play-now__t')
  const small = make('small', '')
  small.append(note)
  text.append(make('b', '', main), small)
  button.toggleAttribute('data-all', on && team !== null)
  button.setAttribute('aria-label', label)
  button.replaceChildren(faces, text)
  button.insertAdjacentHTML('beforeend', CHEVRON)
}
