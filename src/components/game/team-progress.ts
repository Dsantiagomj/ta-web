// Lo que lleva hecho cada personaje de la cuenta en las misiones de una página, y cómo se marca por
// ellos (PREM-9, DESIGN.md, Team). Sin nada que pintar: lo usan la isla de «Mi equipo»
// (team-island.ts) y la guía de un Dofus (src/components/dofus/path-progress.ts).
//
// Lo del personaje activo está en el progreso del navegador, con la regla de «hecha» de siempre
// (`isQuestDone`), y solo se escribe al marcar con todo el equipo. Los demás vienen de `GET /api/equipo`
// y se escriben con `POST /api/progress { profile, entries }`: la entrada de una misión hecha
// o desmarcada es la de `markQuest`, la misma que envía la sincronización.

import { showToast } from '@/components/ui/toast'
import type { StorageLike } from '@/lib/browser-storage/storage'
import {
  onCharacterChange,
  readCharacters,
  type Character,
  type Characters,
} from '@/lib/checklists/progress/character'
import { followProgress } from '@/lib/checklists/progress/follow'
import { isQuestDone, markQuest } from '@/lib/checklists/progress/quest-done'
import { isMarkDone, markChange, type QuestMark } from '@/lib/checklists/progress/quest-mark'
import { emptyProgress } from '@/lib/checklists/progress/store'
import { toEntries, type SyncEntry } from '@/lib/progress-sync/entries'
import { pushEntries } from '@/lib/progress-sync/transport'

import { loadTeam } from './team-load'
import type { ChangeTexts, Target, TeamMarks } from './team-parts'
import { teamStrings as s } from './team-strings'

/** Cuántas escrituras salen a la vez: un equipo entero son hasta ocho en el juego. */
const AT_ONCE = 8

/** La misión de una entrada para otro personaje: la de `markQuest`, la que envía la sincronización. */
function questEntries(change: number[], on: boolean, now: number): SyncEntry[] {
  let progress = emptyProgress()
  // Para desmarcar hace falta que exista: así `markQuest` deja la marca de borrado con la hora.
  if (!on) progress = change.reduce((p, id) => markQuest(p, id, true, now - 1), progress)
  return toEntries(change.reduce((p, id) => markQuest(p, id, on, now), progress))
}

type Outcome = 'ok' | 'readonly' | 'failed'

async function post(profile: string, entries: SyncEntry[]): Promise<Outcome> {
  // La página ya cambió: cambiar de página nada más pulsar no debe cortar la escritura.
  const { status } = await pushEntries(entries, (url, init) => fetch(url, init), {
    profile,
    keepalive: true,
  })
  if (status === 'ok') return 'ok'
  // Lo demás (sin red incluido): el cambio se deshace y se dice.
  return status === 'read-only' ? 'readonly' : 'failed'
}

/**
 * Lo que se sabe de los demás personajes: no hay más que el activo, se está leyendo, ya cubre la
 * página, o la cuenta no lo dio.
 */
export type TeamState = 'alone' | 'waiting' | 'ready' | 'lost'

export interface TeamProgress extends TeamMarks {
  state(): TeamState
  characters(): Characters | null
  others(): Character[]
  /** Mira qué misiones hay en la página y, si cambiaron, lee lo que hizo el equipo. */
  read(): void
  stop(): void
}

export function teamProgress(
  storage: StorageLike,
  {
    ids,
    paint,
    switched = () => {},
  }: {
    /** Las misiones que hay ahora en la página. */
    ids: () => Iterable<number>
    /** Cada vez que cambia lo hecho, los personajes o lo que se sabe de ellos. */
    paint: () => void
    /** Justo antes de pasar a otro personaje o a otra lista de ellos. */
    switched?: () => void
  },
): TeamProgress {
  // El control del personaje activo, la sincronización y otra pestaña mueven sus cuentas.
  const live = followProgress(storage, paint)
  let characters = readCharacters(storage)
  /** Lo que hizo cada personaje (los demás; el activo se lee del navegador). */
  let team = new Map<string, Set<number>>()
  let state: TeamState = 'waiting'
  let pageKey = ''
  let activeKey = ''
  let ticket = 0

  const others = () =>
    characters ? characters.list.filter((c) => c.id !== characters!.active) : []
  const isMe = (c: Character) => c.id === characters?.active
  const has = (c: Character) => (id: number) =>
    isMe(c) ? isQuestDone(live.progress, id) : (team.get(c.id)?.has(id) ?? false)
  const did = (c: Character, mark: QuestMark) => isMarkDone(mark, has(c))

  // El aviso de abajo, con «Deshacer».
  let hush = () => {}
  const say = (text: string, undo?: () => void) => {
    hush = showToast(text, { action: undo && { label: s.undo, run: undo } })
  }

  // ---------- escribir ----------
  const setDone = (c: Character, quests: number[], on: boolean) => {
    const set = team.get(c.id) ?? new Set<number>()
    for (const id of quests) {
      if (on) set.add(id)
      else set.delete(id)
    }
    team.set(c.id, set)
  }

  /** Uno: el activo, en el navegador, que ya lo envía solo; los demás, directos a la cuenta. */
  const write = ({ c, ids: quests, on }: Target): Outcome | Promise<Outcome> => {
    if (!isMe(c)) return post(c.id, questEntries(quests, on, Date.now()))
    const saved = live.update((current, now) =>
      quests.reduce((progress, id) => markQuest(progress, id, on, now), current),
    )
    return saved ? 'ok' : 'failed'
  }

  /**
   * Marca o desmarca para varios personajes a la vez: la página cambia ya, cada uno se guarda
   * con su petición, y el que falla vuelve a como estaba y se dice. Qué misiones
   * cambian en cada uno lo dice markChange, como en el personaje activo. Devuelve los guardados.
   */
  const change = async (
    targets: Target[],
    quest: string,
    who = (saved: Target[]) => (saved.length === 1 ? saved[0]!.c.name : s.everyoneElse),
    texts: ChangeTexts = s,
  ): Promise<Target[]> => {
    // Una lectura que salió antes de este cambio traería lo de antes y lo desharía en pantalla.
    ticket += 1
    for (const t of targets) setDone(t.c, t.ids, t.on)
    const outcomes: Outcome[] = []
    for (let from = 0; from < targets.length; from += AT_ONCE) {
      const some = targets.slice(from, from + AT_ONCE).map(write)
      if (from === 0) paint()
      outcomes.push(...(await Promise.all(some)))
    }
    const saved = targets.filter((_, index) => outcomes[index] === 'ok')
    const lost = targets.findIndex((_, index) => outcomes[index] !== 'ok')
    for (const t of targets) if (!saved.includes(t)) setDone(t.c, t.ids, !t.on)
    paint()
    if (lost >= 0) {
      const { name } = targets[lost]!.c
      say(outcomes[lost] === 'readonly' ? s.readOnly(name) : s.failed(name))
      return saved
    }
    const [first] = saved
    if (!first) return saved
    say(
      (first.on ? texts.toastDone : texts.toastUndone)(quest, who(saved)),
      () =>
        void change(
          saved.map((t) => ({ ...t, on: !t.on })),
          quest,
          who,
          texts,
        ),
    )
    return saved
  }

  /** Los cambios que pide un personaje para una misión: marcarla o desmarcarla. */
  const flip = (c: Character, mark: QuestMark): Target => ({ c, ...markChange(mark, has(c)) })

  // ---------- lo que dice el servidor ----------
  /** Vuelve a leer lo que hizo el equipo cuando cambia la página o el personaje activo. */
  const read = () => {
    if (others().length === 0) {
      state = 'alone'
      pageKey = ''
      activeKey = ''
      return paint()
    }
    const all = [...new Set(ids())].sort((a, b) => a - b)
    if (all.length === 0) return
    const page = `${location.pathname}|${all.join(',')}`
    const active = characters?.active ?? ''
    if (page === pageKey && active === activeKey) return paint()
    // Otra página: lo que había no cubre sus misiones. Otro personaje: lo que había sirve de
    // inicio y se vuelve a leer.
    if (page !== pageKey) state = 'waiting'
    pageKey = page
    activeKey = active
    // Con lo que ya se sabe, pinta ya (si cubre la página); la lectura nueva lo corrige.
    paint()
    const current = (ticket += 1)
    void loadTeam(all).then((fresh) => {
      if (current !== ticket) return
      if (fresh) {
        team = fresh
        state = 'ready'
      } else {
        state = 'lost'
        pageKey = ''
        activeKey = ''
      }
      paint()
    })
  }

  const offCharacter = onCharacterChange(() => {
    const next = readCharacters(storage)
    // Volver con atrás avisa aunque no haya cambiado nada.
    if (JSON.stringify(next) !== JSON.stringify(characters)) switched()
    characters = next
    // El nuevo activo trae su progreso al navegador: sus cuentas salen de ahí.
    live.refresh()
    read()
  })

  return {
    did,
    flip,
    change,
    state: () => state,
    characters: () => characters,
    others,
    read,
    stop: () => {
      live.stop()
      offCharacter()
      ticket += 1
      hush()
    },
  }
}
