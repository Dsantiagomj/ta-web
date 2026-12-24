// Los logros que completó un personaje, en el índice de metalogros (Premium; DESIGN.md,
// Metalogros index components). La baja quest-done-island.ts, y solo si la página la lleva: a los
// demás no les cuesta nada. Fuera de React, como el resto del progreso: el servidor dejó en cada
// fila las misiones de su logro (data-logro) y aquí se cruzan con el progreso del navegador.
//
// Pinta cuatro sitios: `.mt-who`, de quién es el progreso y cuántos logros lleva; las fichas; la
// cabecera de cada zona, y sus filas. MetalogrosIsland abre el panel copiando la lista de la
// zona, así que se marca la lista y el panel sale ya marcado; el abierto se repinta aparte.

import { startCharacterUi } from '@/components/checklist/character-ui'
import {
  achievementProgress,
  isAchievementDone,
  zoneProgress,
  type AchievementRows,
} from '@/lib/achievements/completion'
import { progressStrings } from '@/components/checklist/progress-strings'
import { achievementProgressStrings as s } from '@/lib/achievements/progress-strings'
import { localStore } from '@/lib/browser-storage/storage'
import { onCharacterChange, readCharacters } from '@/lib/checklists/progress/character'
import { onProgressChange } from '@/lib/checklists/progress/follow'
import { isQuestDone } from '@/lib/checklists/progress/quest-done'
import { readProgress } from '@/lib/checklists/progress/store'

import '@/components/checklist/character-ui.css'
import './metalogros-progress.css'

const CHECK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>'

type IsDone = (questId: number) => boolean

function el(tag: string, className: string, text = '') {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

function check(label = '') {
  const mark = el('span', 'mt-ck')
  mark.innerHTML = CHECK
  if (label) mark.append(el('span', 'sr-only', label))
  return mark
}

function bar() {
  const line = el('span', 'mt-bar')
  line.setAttribute('aria-hidden', 'true')
  return line
}

const rowsOf = (scope: ParentNode) => [...scope.querySelectorAll<HTMLElement>('.arow')]
const requirements = (row: HTMLElement): AchievementRows => ({
  rows: row.dataset.logro,
  more: row.dataset.mas !== undefined,
})

/** «54 de 173 logros de misiones», su barra y su porcentaje, que solo es 100 con todos. */
function fillSum(sum: HTMLElement, done: number, total: number, all = false) {
  if (!sum.firstChild) {
    const percent = el('span', 'mt-sum__p')
    percent.setAttribute('aria-hidden', 'true')
    sum.append(el('span', 'mt-sum__t'), bar(), percent)
  }
  const [text, line, percent] = sum.children as unknown as HTMLElement[]
  const [count, rest] = s.count(done, total, all)
  text!.replaceChildren(el('b', '', count), rest)
  line!.style.setProperty('--ratio', String(done / total))
  const value = done === total ? 100 : Math.min(99, Math.round((done / total) * 100))
  percent!.textContent = s.percent(value)
}

/** La fila de un logro: la marca si está completo o, si lleva alguna, «4 de 7». */
function paintRow(row: HTMLElement, isDone: IsDone) {
  const achievement = requirements(row)
  if (!achievement.rows) return
  const { done, total } = achievementProgress(achievement.rows, isDone)
  const complete = isAchievementDone(achievement, isDone)
  const state = complete ? 'done' : done > 0 ? s.of(done, total) : ''
  // La que no cambió se queda: quitarla y ponerla repetiría su entrada.
  if ((row.dataset.mt ?? '') === state) return
  row.dataset.mt = state
  row.querySelector('.mt-row, .mt-ck')?.remove()
  if (complete) row.append(check(s.complete))
  else if (state) {
    const count = el('span', 'mt-row', state)
    count.append(el('span', 'sr-only', s.rowRest))
    row.append(count)
  }
}

/** Por qué no cuentan los logros que no cuentan; con todos contados, nada. */
function noteOf(rows: HTMLElement[], counted: number): string | undefined {
  if (counted === rows.length) return undefined
  const preparing = rows.filter((row) => row.matches('.arow--off')).length
  const others = rows.length - counted - preparing
  if (counted === 0) return preparing > 0 ? s.noneOrPreparing : s.none
  if (others === 0) return s.preparing
  return preparing > 0 ? s.othersOrPreparing : s.others
}

/** Una zona, en su lista o en el panel abierto. Devuelve cuántos logros lleva. */
function paintZone(scope: HTMLElement, isDone: IsDone) {
  const rows = rowsOf(scope)
  for (const row of rows) paintRow(row, isDone)
  const progress = zoneProgress(rows.map(requirements), isDone)
  const head = scope.querySelector('.zone__c') ?? scope.querySelector('.zone__t')
  if (!head) return progress
  let sum = scope.querySelector<HTMLElement>('.mt-zone')
  if (progress.total > 0) {
    if (!sum) {
      sum = el('div', 'mt-sum mt-zone')
      head.after(sum)
    }
    fillSum(sum, progress.done, progress.total, progress.total === rows.length)
  }
  // No depende del progreso: con ponerla una vez basta.
  const note = noteOf(rows, progress.total)
  if (note && !scope.querySelector('.mt-note')) (sum ?? head).after(el('p', 'mt-note', note))
  return progress
}

/** La ficha de una zona; sin ningún logro completo, la de siempre. */
function paintTile(tile: Element, { done, total, complete }: ReturnType<typeof zoneProgress>) {
  let box = tile.querySelector<HTMLElement>('.mt-tile')
  if (done === 0) return box?.remove()
  if (!box) {
    box = el('span', 'mt-tile')
    box.append(bar(), el('span', 'mt-tile__t'))
    tile.append(box)
  }
  box.querySelector<HTMLElement>('.mt-bar')!.style.setProperty('--ratio', String(done / total))
  const label = box.querySelector('.mt-tile__t')!
  label.textContent = complete ? s.complete : s.of(done, total)
  if (!complete) label.append(el('span', 'sr-only', s.tileRest))
  const mark = box.querySelector('.mt-ck')
  if (complete && !mark) label.before(check())
  else if (!complete) mark?.remove()
  box.toggleAttribute('data-full', complete)
}

/**
 * Arranca en `host` (`.mt-who`, vacío en el HTML). `say` avisa si nadie atendió el cambio de
 * personaje, porque la sesión caducó. Devuelve cómo apagarla al salir de la página.
 */
export function startMetalogrosProgress(
  host: HTMLElement,
  say: (text: string) => void,
): () => void {
  const storage = localStore()
  if (!storage) return () => {}
  const root = host.closest<HTMLElement>('.idx') ?? document.body
  const pick = el('div', 'mt-who__pick')
  const sum = el('div', 'mt-sum')
  host.append(pick, sum)
  const who = startCharacterUi({
    host: pick,
    onUnhandled: () => say(progressStrings.character.signIn),
  })

  const paint = () => {
    const progress = readProgress(storage)
    const isDone: IsDone = (id) => isQuestDone(progress, id)
    let done = 0
    let total = 0
    for (const zone of root.querySelectorAll<HTMLElement>('.vd-zone')) {
      const own = paintZone(zone, isDone)
      done += own.done
      total += own.total
      const tile = root.querySelector(`.vd-tile[data-zone="${CSS.escape(zone.id)}"]`)
      if (tile) paintTile(tile, own)
    }
    const open = root.querySelector<HTMLElement>('#zona-panel')
    if (open) paintZone(open, isDone)
    sum.hidden = total === 0
    if (total > 0) fillSum(sum, done, total)
    // Por cuántos personajes hay, no por si el selector está: se descarga aparte y llega después.
    host.toggleAttribute('data-solo', (readCharacters(storage)?.list.length ?? 0) < 2)
  }
  const reread = () => {
    who.refresh()
    paint()
  }
  const offProgress = onProgressChange(reread)
  const offCharacter = onCharacterChange(reread)
  paint()
  return () => {
    offProgress()
    offCharacter()
    who.destroy()
  }
}
