// «¿Con quién juegas?» en la guía de una misión (S10 y S11; DESIGN.md, Who you play with): las caras
// junto a los botones de la cabecera, «Cambiar de personaje» y la fila del equipo en el final, y
// quienes van contigo en el mapa. La parte de la guía de team-island.ts, que le da lo que hizo cada
// uno y guarda los cambios.
//
// Se juega con un personaje, que es el activo de toda la web (cambiarlo se lo pide al menú de la
// cuenta con PICK_CHARACTER_EVENT), o, en un servidor multicuenta, con todos los que tiene ahí.

import { showToast } from '@/components/ui/toast'
import type { StorageLike } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  PICK_CHARACTER_EVENT,
  type Character,
  type Characters,
} from '@/lib/checklists/progress/character'
import { noteRecent, readRecent } from '@/lib/checklists/progress/character-list'
import { parseQuestMark, type QuestMark } from '@/lib/checklists/progress/quest-mark'
import { onServer, pickedTeam, teamKey } from '@/lib/checklists/progress/team-pick'

import './guide-who.css'
import { guideWhoStrings as s } from './guide-who-strings'
import { openPlaySelect, type PlaySelect } from './play-select'
import { setQuestTeam } from './quest-team'
import { CHECK, face, make, makeButton, type Target, type Team } from './team-parts'
import { teamStrings } from './team-strings'

/** Hasta cuántos se ven todos, arriba y al final. */
const FEW = 8
/** Con más, las caras de arriba: el activo y tres más, o cinco del equipo. */
const HEAD_ONE = 4
const HEAD_TEAM = 5
/** Los que van contigo en el mapa, a los lados. */
const BESIDE = 4

const CHEVRON =
  '<svg class="play-now__c" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>'

interface Now {
  box: HTMLElement
  mark: QuestMark
  quest: string
  characters: Characters
  active: Character
  /** El servidor del equipo, si se juega con todos. */
  team: string | null
  /** Los del servidor del activo, él incluido. */
  mates: Character[]
  missing: Character[]
}

export interface GuideWho {
  paint(): void
  close(): void
  stop(): void
}

export function guideWho(
  storage: StorageLike,
  characters: () => Characters | null,
  team: Team,
): GuideWho {
  /** Lo que marcó el último toque del botón del equipo: volver a tocarlo solo deshace eso. */
  let batch: Target[] = []
  let shown = ''
  /** En qué orden sale la fila: primero a quien le falta. No se mueve al marcar. */
  let order: string[] = []
  let unfolded = false
  /** A quién se está cambiando, hasta que la cuenta contesta. */
  let pending: string | null = null
  let select: PlaySelect | null = null
  /** Los que la tenían hecha en el último pintado: a los nuevos les salta la cara. */
  let before: Set<string> | null = null

  const now = (): Now | null => {
    const box = document.querySelector<HTMLElement>('.qd[data-qdone]')
    const all = characters()
    const active = activeCharacter(all)
    if (!box || !all || !active) return null
    const mark = parseQuestMark(box.dataset.qdone!)
    if (mark.ids.length === 0) return null
    const picked = pickedTeam(storage, all)
    const mates = onServer(all.list, active.server)
    return {
      box,
      mark,
      quest: document.querySelector('.qhead__title')?.textContent ?? '',
      characters: all,
      active,
      team: picked,
      mates,
      missing: (picked ? mates : [active]).filter((c) => !team.did(c, mark)),
    }
  }

  const keyOf = ({ team: server, active }: Now) => (server ? teamKey(server) : active.id)
  const names = (list: Character[]) => list.map((c) => c.name)

  const change = (at: Now, targets: Target[]) =>
    team.change(targets, at.quest, (saved) =>
      s.who(
        saved.map((t) => t.c.name),
        at.mates.length,
      ),
    )

  // ---------- el botón de «hecha», con todo el equipo ----------
  const markTeam = () => {
    const at = now()
    if (!at) return
    if (at.missing.length > 0) {
      const targets = at.missing.map((c) => team.flip(c, at.mark))
      batch = targets
      void change(at, targets).then((saved) => {
        if (batch === targets) batch = saved
        paint()
      })
      return
    }
    if (batch.length === 0) return void showToast(s.undoEach)
    const undo = batch
    batch = []
    void change(
      at,
      undo.map((t) => ({ ...t, on: false })),
    )
  }

  const teamText = ({ mates, missing }: Now) => {
    if (missing.length === 0) return s.doneTeam
    if (missing.length === mates.length) return s.markTeam
    return s.markMissing(names(missing), mates.length > FEW)
  }

  // ---------- elegir ----------
  const pick = (key: string) => {
    const at = now()
    if (!at || pending || key === keyOf(at)) return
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
      noteRecent(storage, key, keyOf(at))
      return paint()
    }
    pending = key
    paint()
    const done = () => {
      pending = null
      // El equipo se apunta con el cambio ya hecho: si falla, se sigue como se estaba.
      if (server && characters()?.active === next) noteRecent(storage, key, next)
      paint()
    }
    const event = new CustomEvent(PICK_CHARACTER_EVENT, {
      detail: { id: next, done },
      cancelable: true,
    })
    // Lo cambia el menú de la cuenta, que es quien sincroniza; sin él, la sesión caducó.
    if (!window.dispatchEvent(event)) return
    done()
    showToast(s.unpicked)
  }

  const open = (opener: HTMLElement) => {
    if (select) return
    opener.setAttribute('aria-expanded', 'true')
    select = openPlaySelect(opener, {
      recent: () => readRecent(storage),
      view: () => {
        const at = now()
        if (!at) return null
        const on = at.missing.length === 0
        return {
          characters: at.characters,
          pick: pending ?? keyOf(at),
          busy: pending !== null,
          done: (c) => team.did(c, at.mark),
          foot: {
            text: at.team ? teamText(at) : (on ? s.doneWith : s.markWith)(at.active.name),
            on,
            // Hecha ya al llegar: para quitarla se toca a cada uno.
            off: pending !== null || (at.team !== null && on && batch.length === 0),
          },
        }
      },
      pick,
      // El mismo botón del final: lo que hace con cada elección se decide en un solo sitio.
      mark: () => now()?.box.querySelector<HTMLButtonElement>('.qd__btn--on')?.click(),
      closed: () => {
        select = null
        opener.setAttribute('aria-expanded', 'false')
      },
    })
  }

  const opener = (className: string) => {
    const button = makeButton(className)
    button.setAttribute('aria-haspopup', 'dialog')
    button.setAttribute('aria-expanded', 'false')
    button.addEventListener('click', () => open(button))
    return button
  }

  // ---------- pintar ----------
  /** Una cara con su aro: verde si la hizo, y salta si la acaba de hacer. */
  const head = (c: Character, at: Now, fresh: string[]) => {
    const wrap = make('span', 'play-now__h')
    wrap.toggleAttribute('data-done', team.did(c, at.mark))
    wrap.toggleAttribute('data-you', !at.team && c === at.active)
    stamp(wrap, c, fresh)
    wrap.append(face(c))
    return wrap
  }
  const stamp = (el: HTMLElement, c: Character, fresh: string[]) => {
    const turn = fresh.indexOf(c.id)
    el.toggleAttribute('data-fresh', turn >= 0)
    if (turn >= 0) el.style.setProperty('--turn', String(Math.min(turn, 6)))
  }

  const paintHeader = (at: Now, fresh: string[]) => {
    const acts = document.querySelector('.qhead__acts')
    if (!acts) return
    let button = acts.querySelector<HTMLButtonElement>('.play-now')
    if (!button) {
      button = opener('play-now')
      acts.append(button)
    }
    const { active, mates, missing } = at
    const on = missing.length === 0
    const few = mates.length <= FEW
    const pool = !at.team ? mates : on ? mates : missing
    const heads = few
      ? mates
      : at.team
        ? pool.slice(0, HEAD_TEAM)
        : [active, ...mates.filter((c) => c !== active)].slice(0, HEAD_ONE)
    const faces = make('span', 'play-now__f')
    // Las caras se montan a propósito.
    faces.dataset.layoutLintIgnore = ''
    faces.append(...heads.map((c) => head(c, at, fresh)))
    const rest = few ? 0 : pool.length - heads.length
    if (rest > 0) faces.append(make('span', 'play-now__more', teamStrings.more(rest)))

    const text = make('span', 'play-now__t')
    const state = on ? s.done : s.undone
    if (at.team) {
      text.append(
        make('b', '', on ? s.allDone : s.missing(names(missing))),
        make('small', '', at.team),
      )
    } else {
      const where = make('small', '', active.server ? `${active.server}, ` : '')
      where.append(on ? make('em', '', state) : state)
      text.append(make('b', '', s.playing(active.name)), where)
    }
    button.toggleAttribute('data-all', on && at.team !== null)
    button.setAttribute(
      'aria-label',
      s.openLabel(
        at.team ? s.team : active.name,
        active.server,
        at.team && !on ? s.missing(names(missing)).toLowerCase() : state,
      ),
    )
    button.replaceChildren(faces, text)
    button.insertAdjacentHTML('beforeend', CHEVRON)
  }

  const paintEnd = (at: Now, fresh: string[]) => {
    const { box, mates, active } = at
    let row = box.querySelector<HTMLElement>(':scope > .tm-row')
    if (!row) {
      const button = opener('play-change')
      button.textContent = s.change
      row = make('div', 'tm-row')
      const label = make('span', 'tm-row__lbl')
      label.id = 'tm-lbl'
      const group = make('div', 'tm-row__pjs')
      group.setAttribute('role', 'group')
      group.setAttribute('aria-labelledby', label.id)
      const more = makeButton('play-change play-change--all')
      more.addEventListener('click', () => {
        unfolded = !unfolded
        paint()
      })
      row.append(label, group, more)
      box.querySelector('.qd__btn--on')?.after(button, row)
    }
    const place = (c: Character) => {
      const turn = order.indexOf(c.id)
      return turn < 0 ? order.length : turn
    }
    const list = (at.team ? [...mates] : mates.filter((c) => c !== active)).sort(
      (a, b) => place(a) - place(b),
    )
    const many = list.length > FEW
    const visible = many && !unfolded ? list.slice(0, FEW) : list
    row.hidden = list.length === 0
    const label = row.querySelector<HTMLElement>('.tm-row__lbl')!
    label.textContent = at.team ? s.yourTeam(at.team) : s.others(active.server)
    if (many) {
      const done = list.filter((c) => team.did(c, at.mark)).length
      label.append(' ', make('small', '', s.count(done, list.length)))
    }
    const more = row.querySelector<HTMLButtonElement>('.play-change--all')!
    more.hidden = !many
    more.textContent = unfolded ? s.showLess : s.showAll(list.length)
    more.setAttribute('aria-expanded', String(unfolded))

    const group = row.querySelector<HTMLElement>('.tm-row__pjs')!
    // Con los mismos personajes solo cambian sus estados: el foco se queda en el que se tocó.
    const signature = visible.map((c) => `${c.id}:${c.name}:${c.head}`).join()
    if (group.dataset.sig !== signature) {
      group.dataset.sig = signature
      group.replaceChildren(
        ...visible.map((c) => {
          const button = makeButton('tm-pj')
          // Un nombre largo se corta con puntos suspensivos; el title lo lleva entero (UX-05).
          const name = make('span', 'tm-pj__n', c.name)
          name.title = c.name
          const check = make('span', 'tm-pj__ck')
          check.innerHTML = CHECK
          button.append(face(c), name, check)
          button.addEventListener('click', () => {
            const here = now()
            if (here) void change(here, [team.flip(c, here.mark)])
          })
          return button
        }),
      )
    }
    visible.forEach((c, index) => {
      const button = group.children[index] as HTMLElement
      const on = team.did(c, at.mark)
      button.setAttribute('aria-pressed', String(on))
      button.setAttribute('aria-label', teamStrings.toggleLabel(c.name, on))
      stamp(button, c, fresh)
    })
  }

  /** El mapa de la ruta: contigo van los que aún la tienen que hacer (quest-done-island.ts te pinta a ti). */
  const paintRoute = (at: Now) => {
    const you = document.querySelector('.qroute__you')
    if (!you) return
    let beside = document.querySelector<HTMLElement>('.qroute__van')
    if (!at.team) return beside?.remove()
    if (!beside) {
      beside = make('span', 'qroute__van')
      beside.setAttribute('aria-hidden', 'true')
      you.after(beside)
    }
    const rest = (at.missing.length > 0 ? at.missing : at.mates).slice(1)
    const over = rest.length > BESIDE ? rest.length - (BESIDE - 1) : 0
    beside.replaceChildren(
      ...rest.slice(0, over ? BESIDE - 1 : BESIDE).map((c) => {
        const one = make('span', '')
        one.append(face(c))
        return one
      }),
      ...(over ? [make('span', '', teamStrings.more(over))] : []),
    )
  }

  function paint() {
    const at = now()
    if (!at) {
      setQuestTeam(null)
      return
    }
    const { team: server, mates, mark } = at
    const key = `${location.pathname}|${keyOf(at)}`
    const done = mates.filter((c) => team.did(c, mark)).map((c) => c.id)
    if (key !== shown) {
      shown = key
      batch = []
      unfolded = false
      before = null
      order = [...mates.filter((c) => !done.includes(c.id)).map((c) => c.id), ...done]
    }
    const fresh = before ? done.filter((id) => !before!.has(id)) : []
    before = new Set(done)
    const text = teamText(at)
    setQuestTeam(
      server
        ? {
            done: at.missing.length === 0,
            text,
            label: s.labelTeam(text, at.quest),
            tag: s.tagTeam,
            faces: at.missing.length > 0 ? at.missing : mates,
            toggle: markTeam,
          }
        : null,
    )
    paintHeader(at, fresh)
    paintEnd(at, fresh)
    paintRoute(at)
    select?.paint()
  }

  return {
    paint,
    close: () => select?.close(),
    stop: () => {
      select?.close()
      shown = ''
      setQuestTeam(null)
    },
  }
}
