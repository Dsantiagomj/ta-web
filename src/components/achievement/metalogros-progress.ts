// Lo que completó cada personaje, en el índice de metalogros (Premium; DESIGN.md, Metalogros index
// components). La baja quest-done-island.ts, y solo si la página la lleva: a los demás no les cuesta
// nada. Fuera de React, como el resto del progreso: el servidor dejó en cada logro sus misiones
// (data-logro) y aquí se cruzan con el progreso del navegador y, si se juega con todo el equipo, con
// lo que la cuenta dice de los demás (team-progress.ts). El círculo de cada logro marca todas sus
// misiones de una vez.
//
// El botón «Juegas con …» vive en `.mt-who` y se muda a la cabecera de la zona que se abra
// (metalogros-zones.ts la marca con `data-open`). Pinta la lista de zonas, el mapa y cada logro.

import { metalogrosHide } from './metalogros-hide'
import { classPick, type ClassPick } from './metalogros-class'
import { cityProgress, type CityProgress, type Progress } from './metalogros-city-progress'
import { achievementDoneStrings } from './page/done-strings'
import {
  paintPlayNow,
  playerKey,
  playerNow,
  playOpener,
  playPicker,
  type Player,
} from '@/components/game/play-now'
import { openPlaySelect, type PlaySelect } from '@/components/game/play-select'
import { questDoneStrings } from '@/components/game/quest-done-strings'
import { guideWhoStrings } from '@/components/game/guide-who-strings'
import type { QuestPage } from '@/components/game/quest-done-island'
import type { Target } from '@/components/game/team-parts'
import { teamProgress } from '@/components/game/team-progress'
import {
  achievementMark,
  achievementProgress,
  isAchievementDone,
  questsInRows,
  zoneProgress,
  type AchievementRows,
  type IsDone,
} from '@/lib/achievements/completion'
import { achievementProgressStrings as s } from '@/lib/achievements/progress-strings'
import { localStore } from '@/lib/browser-storage/storage'
import { onCharacterChange, type Character } from '@/lib/checklists/progress/character'
import { readRecent } from '@/lib/checklists/progress/character-list'
import { isQuestDone } from '@/lib/checklists/progress/quest-done'
import { isMarkDone, type QuestMark } from '@/lib/checklists/progress/quest-mark'
import { readProgress } from '@/lib/checklists/progress/store'

import '@/components/game/team.css'
import './metalogros-progress.css'

/** El aviso del que pide algo más que misiones. */
const onlyQuests = { toastDone: s.toastDone }

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>'

function el(tag: string, className: string, text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

const goalsOf = (section: HTMLElement) => [...section.querySelectorAll<HTMLElement>('.wm-goal')]
const requirements = (goal: HTMLElement): AchievementRows => {
  // Uno de alineamiento se despliega: sus misiones van en su `details` (MetalogrosCities.tsx).
  const link = goal.querySelector<HTMLElement>(':scope > a, :scope > details')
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
  /** Alineamiento: se marca y se cuenta por misión. */
  cities: CityProgress | null
  /** Astrub: la misión de su clase. */
  ownClass: ClassPick | null
}

/**
 * Arranca en `host` (`.mt-who`, vacío en el HTML). Devuelve cómo apagarla al salir de la página.
 */
export function startMetalogrosProgress(host: HTMLElement, page: QuestPage): () => void {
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
      cities: cityProgress(section, {
        circle: ({ row, name, mark }, on) => paintQuest(row, name, mark, on),
        repaint: () => paint(),
      }),
      ownClass: classPick(section),
    }
  })
  const hide = metalogrosHide(root, () => paint())
  const opened = () => zones.find(({ section }) => section.id === root.dataset.open)

  // ---------- lo que hizo cada uno ----------
  /** Lo de los demás: solo se piden las misiones de lo que se va a enseñar. */
  const wanted = new Set<number>()
  const data = teamProgress(storage, { ids: () => wanted, paint: () => paint() })
  const learn = (list: Zone[]) => {
    for (const { goals, cities } of list) {
      for (const id of cities?.ids ?? []) wanted.add(id)
      for (const { needs } of goals) {
        for (const id of questsInRows(needs.rows ?? '')) wanted.add(id)
      }
    }
    data.read()
  }
  /** Sin personajes todavía, el progreso de este navegador. */
  let progress = readProgress(storage)
  const has =
    (c: Character | null): IsDone =>
    (id) =>
      c ? data.did(c, { ids: [id], rows: [[id]] }) : isQuestDone(progress, id)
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
  const picker = playPicker(storage, data.characters, () => paint())
  const button = playOpener('play-now', () => {
    if (select) return
    const zone = opened()
    // El selector dice quién completó la zona abierta: con todos, no solo con el que se juega.
    if (zone) learn([zone])
    button.setAttribute('aria-expanded', 'true')
    select = openPlaySelect(button, {
      recent: () => readRecent(storage),
      view: () => {
        const at = playerNow(storage, data.characters())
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
    let note = goal.querySelector<HTMLElement>('.mt-goal')
    if (text && !note) {
      note = el('small', 'mt-goal')
      goal.querySelector('.wm-goal__t')!.append(note)
    }
    if (note) write(note, text)
  }

  // ---------- marcar un logro entero ----------
  /** Lo que marcó el último toque con todo el equipo: volver a tocarlo solo deshace eso. */
  let batch: { row: HTMLElement; targets: Target[] } | null = null

  /** El círculo de `row`, un logro o una misión: `markOf`, lo que marca para cada uno. */
  const press = (
    row: HTMLElement,
    name: string,
    markOf: (c: Character | null) => QuestMark,
    texts?: Parameters<QuestPage['toggle']>[2],
  ) => {
    const at = playerNow(storage!, data.characters())
    if (!at?.team) return page.toggle(markOf(at?.active ?? null), name, texts)

    const { mates } = at
    const missing = mates.filter((c) => !isMarkDone(markOf(c), has(c)))
    const undo = missing.length === 0 && batch?.row === row ? batch.targets : null
    const targets = undo
      ? undo.map((target) => ({ ...target, on: false }))
      : (missing.length > 0 ? missing : mates).map((c) => data.flip(c, markOf(c)))
    const now = missing.length > 0 ? { row, targets } : null
    batch = now
    void data
      .change(
        targets,
        name,
        (saved) =>
          guideWhoStrings.who(
            saved.map(({ c }) => c.name),
            mates.length,
          ),
        texts,
        undo !== null,
      )
      .then((saved) => {
        if (now && batch === now) batch = { row, targets: saved }
      })
  }

  function setCircle(
    row: HTMLElement,
    on: boolean,
    labels: Pick<typeof achievementDoneStrings, 'markLabel' | 'unmarkLabel'>,
    name: string,
    onPress: () => void,
  ) {
    let circle = row.querySelector<HTMLButtonElement>(':scope > .mt-do')
    if (!circle) {
      circle = el('button', 'mt-do') as HTMLButtonElement
      circle.type = 'button'
      circle.innerHTML = `<span class="mt-ck">${CHECK}</span>`
      circle.addEventListener('click', onPress)
      row.append(circle)
    }
    circle.setAttribute('aria-pressed', String(on))
    circle.setAttribute('aria-label', (on ? labels.unmarkLabel : labels.markLabel)(name))
  }

  /** El círculo dice si sus misiones están hechas, también en el que pide algo más que ellas. */
  const paintCircle = (goal: HTMLElement, needs: AchievementRows, who: (Character | null)[]) => {
    if (!needs.rows) return
    const markOf = (c: Character | null) => achievementMark(needs.rows!, has(c))
    const name = goal.querySelector('.wm-goal__t b')!.textContent!
    const texts = needs.more ? { ...achievementDoneStrings, ...onlyQuests } : achievementDoneStrings
    setCircle(
      goal,
      who.every((c) => isMarkDone(markOf(c), has(c))),
      achievementDoneStrings,
      name,
      () => press(goal, name, markOf, texts),
    )
  }

  /** El de una misión de alineamiento. */
  function paintQuest(row: HTMLElement, name: string, mark: QuestMark, on: boolean) {
    setCircle(row, on, questDoneStrings, name, () => press(row, name, () => mark))
  }

  const paintZone = (zone: Zone, done: number, at: Player | null, city?: Progress) => {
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
    row?.toggleAttribute('data-started', done > 0)
    if (small) {
      const line =
        hide.on && done < counted ? s.zoneLeft(counted - done, counted) : s.zoneRow(done, counted)
      write(small, done > 0 ? line : '')
    }

    if (counted > 0) {
      let sum = section.querySelector<HTMLElement>('.mt-zone')
      if (!sum) {
        sum = el('div', 'mt-zone')
        const bar = el('span', 'mt-bar')
        bar.setAttribute('aria-hidden', 'true')
        sum.append(bar, el('b', ''))
        section.querySelector('.wm-zone__h')!.append(sum)
      }
      // En Alineamiento, lo que lleva de su ciudad: los logros de la otra no los va a hacer.
      const own = city ?? { done, total: counted }
      const [alone, together] = city ? [s.city, s.cityTeam] : [s.zone, s.zoneTeam]
      sum.style.setProperty('--ratio', String(own.done / own.total))
      const who = at && at.characters.list.length > 1 ? at.active.name : null
      write(
        sum.querySelector('b')!,
        at?.team ? together(own.done, own.total) : alone(who, own.done, own.total),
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

  /** Lo del equipo en toda la página se pide una vez: lo que cambie después lo sigue `data`. */
  let teamAsked = false
  function paint() {
    progress = readProgress(storage!)
    const at = playerNow(storage!, data.characters())
    // Con todo el equipo hace falta lo de los demás en toda la página.
    if (at?.team && !teamAsked) {
      teamAsked = true
      return learn(zones)
    }
    for (const { ownClass } of zones) ownClass?.paint(at?.active ?? null)
    const who: (Character | null)[] = at?.team ? at.mates : [at?.active ?? null]
    let total = 0
    // Los demás del equipo, aún sin leer: no se dice que les falta lo que no se sabe.
    const ready = !at?.team || data.state() === 'ready'
    if (ready) {
      for (const zone of zones) {
        let done = 0
        for (const { goal, needs } of zone.goals) {
          const state = stateOf(needs, who)
          if (state.complete && !needs.more) done += 1
          if (zone.cities) continue
          paintGoal(goal, state)
          paintCircle(goal, needs, who)
        }
        total += done
        paintZone(zone, done, at, zone.cities?.paint(who, has, at?.active ?? null))
      }
      hide.paint()
    }
    paintButton(at, total)
    select?.paint()
  }

  // Después de `data`, que se suscribió antes: ya sabe quién es el activo.
  const offCharacter = onCharacterChange(() => paint())
  const zoneOpened = new MutationObserver(() => {
    // Si no llegó lo de los demás, se vuelve a pedir.
    if (data.state() === 'lost') data.read()
    else paint()
  })
  zoneOpened.observe(root, { attributeFilter: ['data-open'] })
  paint()
  return () => {
    data.stop()
    offCharacter()
    zoneOpened.disconnect()
    hide.stop()
    for (const { cities, ownClass } of zones) {
      cities?.stop()
      ownClass?.stop()
    }
    select?.close()
    button.remove()
  }
}
