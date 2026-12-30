// Lo que completó cada personaje, en el índice de metalogros (Premium; DESIGN.md, Metalogros index
// components). La baja quest-done-island.ts, y solo si la página la lleva: a los demás no les cuesta
// nada. Fuera de React, como el resto del progreso: el servidor dejó en cada logro sus misiones
// (data-logro) y aquí se cruzan con el progreso del navegador y, si se juega con todo el equipo, con
// lo que la cuenta dice de los demás.
//
// El botón «Juegas con …» vive en `.mt-who` y se muda a la cabecera de la zona que se abra
// (metalogros-zones.ts la marca con `data-open`). Pinta la lista de zonas, el mapa y cada logro.

import {
  paintPlayNow,
  playerKey,
  playerNow,
  playOpener,
  playPicker,
  type Player,
} from '@/components/game/play-now'
import { openPlaySelect, type PlaySelect } from '@/components/game/play-select'
import { loadTeam } from '@/components/game/team-load'
import {
  achievementProgress,
  isAchievementDone,
  questsInRows,
  zoneProgress,
  type AchievementRows,
  type IsDone,
} from '@/lib/achievements/completion'
import { achievementProgressStrings as s } from '@/lib/achievements/progress-strings'
import { localStore } from '@/lib/browser-storage/storage'
import {
  onCharacterChange,
  readCharacters,
  type Character,
} from '@/lib/checklists/progress/character'
import { readRecent } from '@/lib/checklists/progress/character-list'
import { onProgressChange } from '@/lib/checklists/progress/follow'
import { isQuestDone } from '@/lib/checklists/progress/quest-done'
import { readProgress } from '@/lib/checklists/progress/store'

import '@/components/game/team.css'
import './metalogros-progress.css'

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>'

function el(tag: string, className: string, text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

const goalsOf = (section: HTMLElement) => [...section.querySelectorAll<HTMLElement>('.wm-goal')]
const requirements = (goal: HTMLElement): AchievementRows => {
  const link = goal.querySelector<HTMLElement>(':scope > a')
  return { rows: link?.dataset.logro, more: link?.dataset.mas !== undefined }
}

/** Por qué no cuentan los logros que no cuentan; con todos contados, nada. */
function noteOf(goals: HTMLElement[], counted: number): string | undefined {
  if (counted === goals.length) return undefined
  const preparing = goals.filter((goal) => goal.dataset.off !== undefined).length
  const others = goals.length - counted - preparing
  if (counted === 0) return preparing > 0 ? s.noneOrPreparing : s.none
  if (others === 0) return s.preparing
  return preparing > 0 ? s.othersOrPreparing : s.others
}

/** Cambia un texto solo si es otro: así no se anuncia ni se mueve lo que sigue igual. */
const write = (node: HTMLElement, text: string) => {
  if (node.textContent !== text) node.textContent = text
}

interface Zone {
  section: HTMLElement
  goals: { goal: HTMLElement; needs: AchievementRows }[]
  /** Lo que se enciende con la zona completa: su sitio en la lista, en el mapa y su contorno. */
  row: HTMLElement | null
  counted: number
}

/**
 * Arranca en `host` (`.mt-who`, vacío en el HTML). Devuelve cómo apagarla al salir de la página.
 */
export function startMetalogrosProgress(host: HTMLElement): () => void {
  const storage = localStore()
  if (!storage) return () => {}
  const root = host.closest<HTMLElement>('.wm') ?? document.body

  const zones: Zone[] = [...root.querySelectorAll<HTMLElement>('.wm-zone')].map((section) => {
    const goals = goalsOf(section).map((goal) => ({ goal, needs: requirements(goal) }))
    return {
      section,
      goals,
      row: root.querySelector<HTMLElement>(`.wm-row[data-zone="${CSS.escape(section.id)}"]`),
      counted: zoneProgress(
        goals.map(({ needs }) => needs),
        () => false,
      ).total,
    }
  })
  const opened = () => zones.find(({ section }) => section.id === root.dataset.open)

  let characters = readCharacters(storage)
  let progress = readProgress(storage)

  // ---------- lo que hizo cada uno ----------
  /** Lo de los demás: se pide lo que se va a enseñar, y se sabe de qué misiones ya contestaron. */
  let others = new Map<string, Set<number>>()
  let known = new Set<number>()
  let asked = new Set<number>()
  const questsOf = (list: Zone[]) =>
    list.flatMap(({ goals }) => goals.flatMap(({ needs }) => questsInRows(needs.rows ?? '')))
  const learn = async (list: Zone[]) => {
    const mine = asked
    const ids = [...new Set(questsOf(list))].filter((id) => !mine.has(id)).sort((a, b) => a - b)
    if (ids.length === 0) return
    for (const id of ids) mine.add(id)
    const fresh = await loadTeam(ids)
    // El personaje cambió o se salió de la página mientras llegaba: ya no vale.
    if (mine !== asked) return
    // Sin red: se queda como estaba y se vuelve a pedir cuando haga falta otra vez.
    if (!fresh) return ids.forEach((id) => mine.delete(id))
    for (const id of ids) known.add(id)
    for (const [id, done] of fresh) others.set(id, new Set([...(others.get(id) ?? []), ...done]))
    paint()
  }
  const has =
    (c: Character | null): IsDone =>
    (id) =>
      !c || c.id === characters?.active
        ? isQuestDone(progress, id)
        : (others.get(c.id)?.has(id) ?? false)
  /** La zona completa, con todo lo que cuenta. */
  const completed = (c: Character, zone: Zone) => {
    const own = zoneProgress(
      zone.goals.map(({ needs }) => needs),
      has(c),
    )
    return own.total > 0 && own.done === own.total
  }

  // ---------- con quién se juega ----------
  let select: PlaySelect | null = null
  const picker = playPicker(
    storage,
    () => characters,
    () => paint(),
  )
  const button = playOpener('play-now', () => {
    if (select) return
    const zone = opened()
    // El selector dice quién completó la zona abierta: con todos, no solo con el que se juega.
    if (zone) void learn([zone])
    button.setAttribute('aria-expanded', 'true')
    select = openPlaySelect(button, {
      recent: () => readRecent(storage),
      view: () => {
        const at = playerNow(storage, characters)
        if (!at) return null
        const here = opened()
        return {
          characters: at.characters,
          pick: picker.pending ?? playerKey(at),
          busy: picker.pending !== null,
          done: (c) => here !== undefined && completed(c, here),
        }
      },
      pick: (key) => {
        picker.pick(key)
        select?.close()
      },
      texts: { tileLabel: s.tileLabel, count: s.tileCount },
      closed: () => {
        select = null
        button.setAttribute('aria-expanded', 'false')
      },
    })
  })

  const paintButton = (at: Player | null, total: number) => {
    if (!at) return button.remove()
    const zone = opened()
    const home = zone?.section.querySelector<HTMLElement>('.wm-zone__h') ?? host
    if (button.parentElement !== home) {
      const focused = document.activeElement === button
      home.insertBefore(button, home.querySelector('.mt-zone, .mt-note'))
      if (focused) button.focus({ preventScroll: true })
    }
    const { active, team, mates } = at
    const did = (c: Character) => zone !== undefined && completed(c, zone)
    const main = team ? s.playingTeam : s.playing(active.name)
    const note = zone ? (active.server ?? '') : s.total(active.server, total, team !== null)
    paintPlayNow(button, at, {
      done: did,
      missing: zone ? (team ? mates : [active]).filter((c) => !did(c)) : mates,
      main,
      note,
      label: s.openLabel(main, note),
    })
    // Con uno solo no hay a quién cambiar: dice con quién juegas y ya.
    button.disabled = at.characters.list.length < 2
  }

  // ---------- los logros y las zonas ----------
  /** Qué se dice de un logro: completo, cuánto lleva o, con el equipo, a quién le falta. */
  const stateOf = (needs: AchievementRows, who: (Character | null)[]) => {
    if (!needs.rows) return { complete: false, text: '' }
    const missing = who.filter((c) => !isAchievementDone(needs, has(c)))
    if (missing.length === 0) return { complete: true, text: '' }
    if (who.length > 1) {
      const names = missing.length < who.length ? missing.map((c) => c!.name) : []
      return { complete: false, text: names.length ? s.missing(names) : '' }
    }
    const { done, total } = achievementProgress(needs.rows, has(who[0]!))
    return { complete: false, text: done > 0 ? s.quests(done, total) : '' }
  }

  const paintGoal = (goal: HTMLElement, { complete, text }: ReturnType<typeof stateOf>) => {
    goal.toggleAttribute('data-done', complete)
    let mark = goal.querySelector<HTMLElement>('.mt-ck')
    if (complete && !mark) {
      mark = el('span', 'mt-ck')
      mark.innerHTML = CHECK
      mark.append(el('span', 'sr-only', s.complete))
      goal.querySelector('.wm-goal__i')!.after(mark)
    } else if (!complete) mark?.remove()
    let note = goal.querySelector<HTMLElement>('.mt-goal')
    if (text && !note) {
      note = el('small', 'mt-goal')
      goal.querySelector('.wm-goal__t')!.append(note)
    }
    if (note) write(note, text)
  }

  const paintZone = (zone: Zone, done: number, at: Player | null) => {
    const { section, row, goals, counted } = zone
    const complete = counted > 0 && done === counted
    for (const node of [
      row,
      ...root.querySelectorAll(`:is(.wm-pin, .wm-land)[data-zone="${CSS.escape(section.id)}"]`),
    ]) {
      node?.toggleAttribute('data-full', complete)
    }
    const meta = row?.querySelector('.wm-row__t')
    let small = meta?.querySelector<HTMLElement>('.mt-row')
    if (meta && !small && done > 0) {
      small = el('small', 'mt-row')
      meta.append(small)
    }
    if (small) write(small, done > 0 ? s.zoneRow(done, counted) : '')

    if (counted > 0) {
      let sum = section.querySelector<HTMLElement>('.mt-zone')
      if (!sum) {
        sum = el('div', 'mt-zone')
        const bar = el('span', 'mt-bar')
        bar.setAttribute('aria-hidden', 'true')
        sum.append(bar, el('b', ''))
        section.querySelector('.wm-zone__h')!.append(sum)
      }
      sum.style.setProperty('--ratio', String(done / counted))
      const who = at && at.characters.list.length > 1 ? at.active.name : null
      write(
        sum.querySelector('b')!,
        at?.team ? s.zoneTeam(done, counted) : s.zone(who, done, counted),
      )
    }
    // No depende del progreso: con ponerla una vez basta.
    const why = noteOf(
      goals.map(({ goal }) => goal),
      counted,
    )
    if (why && !section.querySelector('.mt-note')) {
      section.querySelector('.wm-zone__h')!.append(el('p', 'mt-note', why))
    }
  }

  function paint() {
    const at = playerNow(storage!, characters)
    const who: (Character | null)[] = at?.team ? at.mates : [at?.active ?? null]
    let total = 0
    // Los demás del equipo, aún sin leer: no se dice que les falta lo que no se sabe.
    const ready = !at?.team || questsOf(zones).every((id) => known.has(id))
    if (ready) {
      for (const zone of zones) {
        let done = 0
        for (const { goal, needs } of zone.goals) {
          const state = stateOf(needs, who)
          if (state.complete && !needs.more) done += 1
          paintGoal(goal, state)
        }
        total += done
        paintZone(zone, done, at)
      }
    }
    paintButton(at, total)
    select?.paint()
    if (at?.team) void learn(zones)
  }

  const reread = () => {
    const before = characters?.active
    characters = readCharacters(storage)
    progress = readProgress(storage)
    if (characters?.active !== before) {
      // El que era activo pasa a ser de los demás: lo suyo se vuelve a leer.
      others = new Map()
      known = new Set()
      asked = new Set()
    }
    paint()
  }
  const offProgress = onProgressChange(reread)
  const offCharacter = onCharacterChange(reread)
  const zoneOpened = new MutationObserver(() => paint())
  zoneOpened.observe(root, { attributeFilter: ['data-open'] })
  paint()
  return () => {
    asked = new Set()
    offProgress()
    offCharacter()
    zoneOpened.disconnect()
    select?.close()
    button.remove()
  }
}
