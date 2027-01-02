// «¿Con quién juegas?» en la guía de una misión (S10 y S11; DESIGN.md, Who you play with): las caras
// junto a los botones de la cabecera, «Cambiar de personaje» y la fila del equipo en el final, y
// quienes van contigo en el mapa. La parte de la guía de team-island.ts, que le da lo que hizo cada
// uno y guarda los cambios. En la página de un logro es lo mismo, con todas sus misiones: cambian los
// textos y cada uno dice cuántas lleva.
//
// Se juega con un personaje, que es el activo de toda la web (cambiarlo se lo pide al menú de la
// cuenta con PICK_CHARACTER_EVENT), o, en un servidor multicuenta, con todos los que tiene ahí.

import {
  achievementDoneStrings,
  achievementWhoStrings,
} from '@/components/achievement/page/done-strings'
import { rowMarks } from '@/components/achievement/page/quest-rows'
import { showToast } from '@/components/ui/toast'
import type { StorageLike } from '@/lib/browser-storage/storage'
import type { Character, Characters } from '@/lib/checklists/progress/character'
import { readRecent } from '@/lib/checklists/progress/character-list'
import { parseQuestMark, type QuestMark } from '@/lib/checklists/progress/quest-mark'

import './guide-who.css'
import { guideWhoStrings } from './guide-who-strings'
import {
  FEW,
  paintPlayNow,
  playerKey,
  playerNow,
  playOpener,
  playPicker,
  type Player,
} from './play-now'
import { openPlaySelect, type PlaySelect } from './play-select'
import { setQuestTeam } from './quest-team'
import { CHECK, face, make, makeButton, type Target, type Team } from './team-parts'
import { teamStrings } from './team-strings'

/** Los que van contigo en el mapa, a los lados. */
const BESIDE = 4

const achievementTexts = { ...guideWhoStrings, ...achievementWhoStrings }

interface Now extends Player {
  box: HTMLElement
  mark: QuestMark
  s: typeof guideWhoStrings
  /** En un logro, cuántas de sus misiones hizo; en una guía, nada. */
  progress: ((c: Character) => [done: number, total: number]) | null
  quest: string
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
  let saving: Promise<Target[]> = Promise.resolve([])
  let shown = ''
  /** En qué orden sale la fila: primero a quien le falta. No se mueve al marcar. */
  let order: string[] = []
  let unfolded = false
  let select: PlaySelect | null = null
  /** Los que la tenían hecha en el último pintado: a los nuevos les salta la cara. */
  let before: Set<string> | null = null

  const now = (): Now | null => {
    const box = document.querySelector<HTMLElement>('.qd[data-qdone]')
    const player = playerNow(storage, characters())
    if (!box || !player) return null
    const mark = parseQuestMark(box.dataset.qdone!)
    if (mark.ids.length === 0) return null
    const { active, mates } = player
    const achievement = box.closest('.lo')
    const rows = achievement && rowMarks(achievement)
    return {
      ...player,
      s: achievement ? achievementTexts : guideWhoStrings,
      progress: rows && ((c) => [rows.filter((row) => team.did(c, row)).length, rows.length]),
      box,
      mark,
      quest: document.querySelector('.qhead__title')?.textContent ?? '',
      missing: (player.team ? mates : [active]).filter((c) => !team.did(c, mark)),
    }
  }

  const names = (list: Character[]) => list.map((c) => c.name)

  const change = (at: Now, targets: Target[], undoing = false) =>
    team.change(
      targets,
      at.quest,
      (saved) =>
        at.s.who(
          saved.map((t) => t.c.name),
          at.mates.length,
        ),
      at.progress ? achievementDoneStrings : undefined,
      undoing,
    )

  // ---------- el botón de «hecha», con todo el equipo ----------
  const markTeam = () => {
    const at = now()
    if (!at) return
    if (at.missing.length > 0) {
      const targets = at.missing.map((c) => team.flip(c, at.mark))
      batch = targets
      saving = change(at, targets)
      void saving.then((saved) => {
        if (batch === targets) batch = saved
        paint()
      })
      return
    }
    if (batch.length === 0) return void showToast(at.s.undoEach)
    batch = []
    // Cómo estaba cada uno se sabe al guardarse: un segundo toque muy rápido espera a eso.
    void saving.then((saved) =>
      change(
        at,
        saved.map((t) => ({ ...t, on: false })),
        true,
      ),
    )
  }

  const teamText = ({ s, mates, missing }: Now) => {
    if (missing.length === 0) return s.doneTeam
    if (missing.length === mates.length) return s.markTeam
    return s.markMissing(names(missing), mates.length > FEW)
  }

  // ---------- elegir ----------
  const picker = playPicker(storage, characters, () => paint())

  const open = (opener: HTMLElement) => {
    const first = now()
    if (select || !first) return
    opener.setAttribute('aria-expanded', 'true')
    select = openPlaySelect(opener, {
      recent: () => readRecent(storage),
      view: () => {
        const at = now()
        if (!at) return null
        const on = at.missing.length === 0
        const { s } = at
        return {
          characters: at.characters,
          pick: picker.pending ?? playerKey(at),
          busy: picker.pending !== null,
          done: (c) => team.did(c, at.mark),
          foot: {
            text: at.team ? teamText(at) : (on ? s.doneWith : s.markWith)(at.active.name),
            on,
            // Hecha ya al llegar: para quitarla se toca a cada uno.
            off: picker.pending !== null || (at.team !== null && on && batch.length === 0),
          },
        }
      },
      pick: picker.pick,
      texts: first.s,
      // El mismo botón del final: lo que hace con cada elección se decide en un solo sitio.
      mark: () => now()?.box.querySelector<HTMLButtonElement>('.qd__btn--on')?.click(),
      closed: () => {
        select = null
        opener.setAttribute('aria-expanded', 'false')
      },
    })
  }

  // ---------- pintar ----------
  /** Verde si la hizo, y salta si la acaba de hacer. */
  const stamp = (el: HTMLElement, c: Character, fresh: string[]) => {
    const turn = fresh.indexOf(c.id)
    el.toggleAttribute('data-fresh', turn >= 0)
    if (turn >= 0) el.style.setProperty('--turn', String(Math.min(turn, 6)))
  }

  const paintHeader = (at: Now, fresh: string[]) => {
    const acts = document.querySelector('.qhead__acts, .lo__acts')
    if (!acts) return
    let button = acts.querySelector<HTMLButtonElement>('.play-now')
    if (!button) {
      button = playOpener('play-now', open)
      acts.append(button)
    }
    const { s, active, missing, progress } = at
    const on = missing.length === 0
    const state = on
      ? s.done
      : progress
        ? achievementWhoStrings.progress(...progress(active))
        : s.undone
    const where = document.createDocumentFragment()
    where.append(active.server ? `${active.server}, ` : '', on ? make('em', '', state) : state)
    paintPlayNow(button, at, {
      done: (c) => team.did(c, at.mark),
      missing,
      main: !at.team ? s.playing(active.name) : on ? s.allDone : s.missing(names(missing)),
      note: at.team ?? where,
      label: s.openLabel(
        at.team ? s.team : active.name,
        active.server,
        at.team && !on ? s.missing(names(missing)).toLowerCase() : state,
      ),
      stamp: (wrap, c) => stamp(wrap, c, fresh),
    })
  }

  const paintEnd = (at: Now, fresh: string[]) => {
    const { s, box, mates, active, progress } = at
    let row = box.querySelector<HTMLElement>(':scope > .tm-row')
    if (!row) {
      const button = playOpener('play-change', open)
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
      if (progress) paintProgress(button, on ? '' : achievementWhoStrings.pill(...progress(c)))
    })
  }

  /** Cuánto lleva cada uno de un logro que aún no tiene. */
  const paintProgress = (button: HTMLElement, text: string) => {
    let small = button.querySelector('small')
    if (!text) return small?.remove()
    if (!small) button.querySelector('.tm-pj__n')!.after((small = make('small', 'tm-pj__p')))
    small.textContent = text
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
    const { s, team: server, mates, mark, box } = at
    // Otra página, otro jugador u otra vía del logro.
    const key = `${location.pathname}|${playerKey(at)}|${box.dataset.qdone}`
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
