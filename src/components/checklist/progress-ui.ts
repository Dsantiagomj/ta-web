// El progreso en la página de una checklist: lee y guarda ta-web:progress (con el motor de
// src/lib/checklists/progress/) y pinta lo marcado sobre el HTML del servidor: las casillas de
// los pasos, las misiones, los prerrequisitos y los objetos, la franja con el porcentaje, los
// filtros Pendientes y Hechos, la copia de seguridad y el reinicio. Lo usa ChecklistIsland.
import {
  checklistModel,
  markFinishedSteps,
  nextPending,
  progressPct,
  questState,
  setOwned,
  setPrereq,
  setQuest,
  setStep,
  partUsed,
  stepBlock,
  stepDone,
  stepsDone,
  type QuestState,
} from '@/lib/checklists/progress/engine'
import {
  ownedParts,
  PREREQUISITE_PART,
  updateProgress,
  type Progress,
} from '@/lib/checklists/progress/store'
import { prepareToast, showToast, type ToastAction } from '@/components/ui/toast'
import { localStore, storedKeys } from '@/lib/browser-storage/storage'
import { apart, apartView } from '@/lib/checklists/progress/apart'
import { activeReadOnly, onCharacterChange } from '@/lib/checklists/progress/character'
import { followProgress, type ProgressChange } from '@/lib/checklists/progress/follow'
import { legacyHeld, pendingLegacy } from '@/lib/checklists/progress/legacy-keys'
import { setSoul } from '@/lib/checklists/progress/souls'
import { sharedUntil } from '@/lib/checklists/progress/shared-until'
import type { ChecklistIslandData } from '@/lib/checklists/page'
import { onDemand } from '@/lib/site/on-demand'
import { fold } from '@/lib/text/fold'

import {
  createBackup,
  paintProgressState,
  prepareMenu,
  progressDialog,
  wireProgressDialogs,
  progressStorage,
  safeStorage,
  withMenu,
  type MenuPage,
} from './progress-shared'
import { startCharacterUi } from './character-ui'
import { progressStrings as s } from './progress-strings'
import { startRoad } from './road-ui'
import { checklistSettings, onSettingsChange, setSettings } from './settings'
import type { StepSettings } from './step-settings'
import { stepSettingsPart, stepSettingsWanted } from './step-settings-part'

type Filter = 'todo' | 'done' | 'all'

const SOON_STEPS = 5

export interface ProgressUi {
  /** Si el paso N pasa el filtro Pendientes, Hechos o Todos. */
  matches(n: number): boolean
  /** Lo que dice la lista vacía por el filtro, o null con Todos. */
  emptyText(): string | null
  /** El primer paso sin hacer, o 0 si no queda ninguno. */
  next(): number
  /** El ajuste «Pasos hechos» cambió: la lista lo sigue. */
  followDone(): void
  /** Un paso que acaba de llegar del servidor: enciende sus controles y pinta lo guardado. */
  adopt(step: HTMLElement): void
  destroy(): void
}

interface Options {
  /** Abre el paso N al lado de la lista (o en la hoja del móvil). */
  pick(n: number): void
  /** Vuelve a aplicar el buscador y el filtro a la lista. */
  refilter(): void
  /** El paso abierto. */
  current?(): number
}

/** Lo que dura el destello de una misión recién marcada (`ck-q-flash`, checklist.css). */
const FLASH_MS = 700

/** «Deshacer» baja al marcar una misión, con el aviso que lo ofrece: quien solo lee no lo paga. */
const undoPart = onDemand(() => import('@/lib/checklists/progress/undo'))

const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
]

export function startProgress(
  data: ChecklistIslandData,
  { pick, refilter, current: opened }: Options,
): ProgressUi {
  const m = checklistModel(data)
  // Lo que no cabe en el navegador sigue a la vista mientras la página esté abierta.
  const live = followProgress(progressStorage, reload, { keepUnsaved: true })
  // Sin Premium, esta checklist no ve lo que se hace en las demás (apart.ts): lo que se pinta y se
  // cambia es su vista, y lo guardado (`live.progress`) lo lleva todo.
  let until = sharedUntil()
  let view: [saved: Progress, until: number, seen: Progress] | undefined
  const seen = () => {
    const saved = live.progress
    if (view?.[0] !== saved || view[1] !== until) {
      view = [saved, until, apartView(saved, m.id, until)]
    }
    return view[2]
  }
  const mine = (change: ProgressChange) => apart(m, () => until, change)
  /** El progreso que hay pintado. */
  let shown: Progress | null = null
  const settingFilter = (): Filter => (checklistSettings().done === 'hide' ? 'todo' : 'all')
  let filter: Filter = settingFilter()
  let category = ''
  let warned = false
  // El 0 son los prerrequisitos: su parte de lo conseguido es «#pre».
  const stepIdOf = (n: number) => (n === 0 ? PREREQUISITE_PART : m.steps[n - 1]?.id)
  // Las hijas que faltan son de su mismo paso, que está en la página; las que dan por hecha a otra
  // y las que impiden desmarcar un paso pueden ser de uno que aún no se abrió: su nombre viene en
  // los datos.
  const questName = (id: number) =>
    data.names?.[id] ??
    document.querySelector<HTMLElement>(`.ck-q[data-q="${id}"]`)?.dataset.qName ??
    null
  const nameOf = (id: number) => questName(id) ?? String(id)
  /** El aviso de abajo; `hush` cierra el último. */
  prepareToast()
  let hush = () => {}
  const toast = (text: string, action?: ToastAction) => {
    hush = showToast(text, { action })
  }
  // «Progreso de [personaje]» con varios personajes (PREM-1).
  const who = startCharacterUi({ onUnhandled: () => toast(s.character.signIn) })
  /** El progreso al que vuelve el «Deshacer» del aviso; null sin aviso que deshaga. */
  let undoFrom: Progress | null = null
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  // El camino de Dofus del rush; null en una checklist de un solo Dofus.
  const road = startRoad()
  let inStep: StepSettings | null = null
  let stopped = false
  /** Pone en marcha los ajustes de dentro del paso con el primero que haga falta. */
  function startStepPart(animate: boolean) {
    if (inStep || !stepSettingsWanted()) return
    const start = (part: NonNullable<typeof stepSettingsPart.now>) => {
      if (stopped || inStep) return
      inStep = part.startStepSettings()
      inStep.paint(animate)
    }
    if (stepSettingsPart.now) start(stepSettingsPart.now)
    else stepSettingsPart.load().then(start, (error: unknown) => console.error(error))
  }
  const offSettings = onSettingsChange(() => startStepPart(true))

  /** Marca aquí los pasos que otra checklist dejó con todo terminado (markFinishedSteps). */
  function settle() {
    const finished = mine((current, now) => markFinishedSteps(current, m, now))
    // Un personaje de solo ver no guarda nada: lo deducido se pinta pero no se escribe.
    if (activeReadOnly(safeStorage)) live.show(finished)
    else live.update(finished)
  }

  /** Antes de cambiar algo: lo que otra pestaña guardó y aún no avisó. */
  function catchUp() {
    if (live.refresh()) settle()
  }

  /** Si el progreso ya no es el que dejó la misión marcada, su «Deshacer» se va con el aviso. */
  function dropUndo() {
    if (undoFrom && seen() !== undoFrom) {
      undoFrom = null
      hush()
    }
  }

  /** Con un personaje de solo ver, lo marcado no se guarda: se repinta como estaba y se dice. */
  function refuse(): boolean {
    const locked = who.locked()
    if (!locked) return false
    const writable = who.writable()
    toast(
      s.character.blocked(locked.name),
      writable
        ? { label: s.character.switchTo(writable.name), run: () => void who.pick(writable.id) }
        : undefined,
    )
    render()
    return true
  }

  /**
   * Guarda lo que cambia `next` y lo pinta; sin cambios, no hace nada. false si no quedó guardado,
   * y se dice (sin sitio, solo la primera vez).
   */
  function save(next: ProgressChange): boolean {
    catchUp()
    if (next(live.progress, Date.now()) !== live.progress && refuse()) return false
    const saved = live.update(next)
    if (seen() === shown) return saved
    dropUndo()
    if (!saved && !warned) {
      warned = true
      toast(s.notSaved)
    }
    render(true)
    if (filter !== 'all') refilter()
    return saved
  }

  /** Los Dofus del camino y los pasos que los dan: hecho uno, sale conseguido sin marcarlo. */
  const givenIn = new Map(data.items?.map(([key, , , , steps]) => [key, steps]))
  const given = (key: string) => givenIn.get(key)?.some((n) => used(n)) ?? false
  const ownedKey = (key: string, stepId?: string) =>
    given(key) || Boolean(seen().owned[key] || (stepId && seen().owned[`${key}#${stepId}`]))

  /** Los pasos que piden un objeto (0: los prerrequisitos), estén o no en la página. */
  const askedIn = (key: string): number[] => {
    const item = data.items?.find(([other]) => other === key)
    return item ? [...item[1], ...item[3]] : []
  }
  /** Lo que suma Objetos, esté o no en la página: sin lo que solo hace falta tener. */
  const totals = (data.items ?? []).filter(([, steps]) => steps.length)
  const owned = ([key, steps, prereqs]: (typeof totals)[number]) =>
    steps.every((n) => partUsed(seen(), m, n, prereqs) || ownedKey(key, stepIdOf(n)))
  /** Los prerrequisitos que gastan un objeto, de su data-pre («l11 l4»). */
  const pres = (value?: string) => (value ? value.split(' ').filter(Boolean) : [])
  /** La parte del paso n (0: los prerrequisitos) ya se gastó (partUsed del motor). */
  const used = (n: number, pre?: string) => partUsed(seen(), m, n, pres(pre))

  function lockText(state: QuestState): string {
    const lock = state.lock
    if (lock && 'step' in lock) return s.lockedStep(lock.step)
    if (lock && 'need' in lock) return s.lockedNeed(nameOf(lock.need))
    if (lock && 'alone' in lock) {
      const name = nameOf(lock.alone)
      return s.lockedAlone(name === String(lock.alone) ? null : name)
    }
    if (lock && 'any' in lock) return s.lockedAny
    if (state.elsewhere !== undefined) return s.doneElsewhere(state.elsewhere)
    if (state.wait) return s.waiting(state.wait.map(nameOf))
    return ''
  }

  function renderQuests() {
    const progress = seen()
    for (const row of $$('.ck-q[data-q]')) {
      const index = Number(row.dataset.qStep) - 1
      const state = questState(progress, m, index, Number(row.dataset.q))
      row.dataset.state = state.done ? 'done' : state.wait ? 'wait' : state.at ? 'stop' : 'todo'
      const hit = row.querySelector<HTMLButtonElement>('[data-q-hit]')
      if (hit) {
        const name = hit.dataset.name ?? ''
        hit.setAttribute('aria-pressed', String(state.done))
        hit.setAttribute('aria-label', state.done ? s.unmarkQuest(name) : s.markQuest(name))
        hit.disabled = Boolean(state.lock)
      }
      const lock = row.querySelector<HTMLElement>('[data-ck-lock]')
      if (lock) {
        const text = lockText(state)
        lock.textContent = text
        lock.hidden = !text
      }
      // Los objetivos hechos: hasta donde va la misión (la parada, aunque su paso esté hecho).
      const saved = progress.quests[row.dataset.q ?? '']?.o
      const reached = typeof saved === 'number' && saved > 0 ? saved : state.done ? Infinity : 0
      for (const objective of $$('.ck-o', row)) {
        objective.dataset.state = Number(objective.dataset.i) < reached ? 'done' : 'todo'
      }
    }
  }

  /** Las almas del Ocre que se capturan en los pasos: las mismas de su checklist. */
  function renderSouls() {
    for (const box of $$<HTMLInputElement>('[data-ck-soul]')) {
      box.checked = Object.hasOwn(seen().souls, box.dataset.ckSoul ?? '')
      box.closest('.ck-need')?.toggleAttribute('data-owned', box.checked)
    }
  }

  function badge(tab: 'pre' | 'obj', pending: number) {
    const el = document.querySelector<HTMLElement>(`[data-tab="${tab}"] .ck-badge`)
    if (!el) return
    el.textContent = pending ? String(pending) : '✓'
    el.toggleAttribute('data-ok', !pending)
    el.setAttribute('aria-label', s.pendingBadge(pending, tab))
  }

  function renderItems() {
    // Lo de cada paso de Necesitarás: conseguido, o gastado si el paso está hecho.
    for (const box of $$<HTMLInputElement>('[data-own]')) {
      const [key, stepId] = ownedParts(box.dataset.own ?? '')
      const spent =
        stepId === PREREQUISITE_PART
          ? used(0, box.dataset.pre)
          : stepDone(seen(), m, m.index.get(stepId ?? '') ?? -1)
      box.checked = spent || ownedKey(key, stepId)
      box.disabled = spent || given(key)
      box.closest('.ck-need')?.toggleAttribute('data-owned', box.checked)
    }
    // Objetos: cada objeto sumado, en su grupo.
    const pendingWithItems = new Set<number>()
    const slots = $$('[data-ck-slot]')
    for (const slot of slots) {
      for (const n of (slot.dataset.steps ?? '').split(' ').map(Number)) {
        if (!used(n, slot.dataset.pre)) pendingWithItems.add(n)
      }
    }
    // Los prerrequisitos que faltan van primero y no cuentan entre los cinco pasos.
    const pendingSteps = [...pendingWithItems].filter((n) => n > 0).sort((a, b) => a - b)
    const soon = new Set([
      ...(pendingWithItems.has(0) ? [0] : []),
      ...pendingSteps.slice(0, SOON_STEPS),
    ])
    const pendingOnly =
      document.querySelector<HTMLInputElement>('[data-ck-pending]')?.checked ?? true
    // El buscador de Objetos: cada palabra, sin tildes, en los nombres de la casilla.
    const query = document.querySelector<HTMLInputElement>('[data-ck-iq]')?.value.trim() ?? ''
    const words = fold(query).split(/\s+/).filter(Boolean)
    const lists = new Map(
      $$('[data-ck-group]').map((section) => [section.dataset.ckGroup, section] as const),
    )
    const sorted = {
      soon: [] as HTMLElement[],
      later: [] as HTMLElement[],
      used: [] as HTMLElement[],
    }
    for (const slot of slots) {
      const key = slot.dataset.ckSlot ?? ''
      const steps = (slot.dataset.steps ?? '').split(' ').map(Number)
      const pre = slot.dataset.pre
      const spent = steps.every((n) => used(n, pre))
      const have = steps.every((n) => used(n, pre) || ownedKey(key, stepIdOf(n)))
      const box = slot.querySelector<HTMLInputElement>('input')
      if (box) {
        box.checked = have
        box.disabled = spent || given(key)
      }
      slot.toggleAttribute('data-owned', have)
      slot.toggleAttribute('data-used', spent)
      const text = slot.dataset.search ?? ''
      slot.hidden =
        (Boolean(category) && slot.dataset.cat !== category) ||
        !words.every((word) => text.includes(word))
      sorted[spent ? 'used' : steps.some((n) => soon.has(n)) ? 'soon' : 'later'].push(slot)
    }
    for (const [group, list] of Object.entries(sorted)) {
      const section = lists.get(group)
      const ul = section?.querySelector('ul')
      if (!section || !ul) continue
      for (const slot of list) if (slot.parentElement !== ul) ul.append(slot)
      const shown = list.filter((slot) => !slot.hidden).length
      const count = section.querySelector('[data-ck-gc]')
      if (count) count.textContent = s.groupCount(shown)
      section.hidden = !shown || (group === 'used' && pendingOnly)
    }
    const visible = slots.filter(
      (slot) => !slot.hidden && !slot.closest<HTMLElement>('[data-ck-group]')?.hidden,
    ).length
    const empty = document.querySelector<HTMLElement>('[data-ck-iempty]')
    if (empty) {
      empty.hidden = !query || visible > 0
      empty.textContent = empty.hidden ? '' : s.itemsEmpty(query)
    }
    const status = document.querySelector('[data-ck-istatus]')
    if (status) status.textContent = query ? s.itemsFound(visible) : ''
    badge('obj', totals.filter((item) => !owned(item)).length)
  }

  /** `animate`: lo pinta un cambio de la persona, no la carga ni otra pestaña. */
  function render(animate = false) {
    const progress = seen()
    shown = progress
    const done = stepsDone(progress, m)
    const next = nextPending(progress, m)
    for (const box of $$<HTMLInputElement>('[data-step-check]')) {
      box.checked = stepDone(progress, m, Number(box.dataset.stepCheck) - 1)
    }
    for (const row of $$('.ck-row')) {
      const n = Number(row.dataset.n)
      row.toggleAttribute('data-done', stepDone(progress, m, n - 1))
      row.toggleAttribute('data-next', next === n - 1)
    }
    for (const button of $$<HTMLButtonElement>('[data-complete]')) {
      const n = Number(button.dataset.complete)
      const isDone = stepDone(progress, m, n - 1)
      button.textContent = isDone ? s.uncomplete(n) : s.complete(n)
      button.toggleAttribute('data-done', isDone)
      button.setAttribute('aria-pressed', String(isDone))
    }

    const pct = progressPct(progress, m)
    const pctText = s.pct(pct)
    for (const el of $$('[data-ck-pct]')) el.textContent = pctText
    paintProgressState(pct)
    const bar = document.querySelector<HTMLElement>('[data-ck-bar]')
    if (bar) {
      bar.style.setProperty('--ratio', String(pct / 100))
      bar.setAttribute('aria-valuenow', String(Math.round(pct)))
      bar.setAttribute('aria-valuetext', s.barValue(pctText, done, m.steps.length))
    }
    for (const el of $$('[data-ck-sdone]')) el.textContent = String(done)
    const nextButton = document.querySelector<HTMLElement>('[data-ck-next]')
    if (nextButton) {
      nextButton.toggleAttribute('data-finished', next < 0)
      const label = nextButton.querySelector('[data-ck-next-n]')
      if (label) label.textContent = String(next + 1)
    }
    const counts = { todo: m.steps.length - done, done, all: m.steps.length }
    for (const el of $$('[data-ck-fc]')) el.textContent = String(counts[el.dataset.ckFc as Filter])

    renderQuests()
    renderSouls()

    let prereqsPending = 0
    for (const box of $$<HTMLInputElement>('[data-pre-check]')) {
      box.checked = Boolean(progress.prereqs[`${m.id}:${box.dataset.preCheck}`])
      if (!box.checked) prereqsPending++
    }
    // Cuántos hay hechos en cada grupo: «3/11».
    for (const count of $$('[data-ck-pg-n]')) {
      const group = count.closest('.ck-pg')
      if (!group) continue
      const boxes = $$<HTMLInputElement>('[data-pre-check]', group)
      count.textContent = `${boxes.filter((box) => box.checked).length}/${boxes.length}`
    }
    badge('pre', prereqsPending)
    renderItems()
    road?.paint((stepId) => {
      const index = m.index.get(stepId)
      return index !== undefined && stepDone(progress, m, index)
    }, animate)
    inStep?.paint(animate)
  }

  // ---------- la copia de seguridad y el reinicio ----------
  const backup = createBackup({
    get: () => {
      live.refresh()
      reload()
      return live.progress
    },
    toast,
  })

  /** Lo que usan el reinicio y la restauración, que bajan con el menú «⋯». */
  const menuPage: MenuPage = {
    progress: seen,
    own: mine,
    save: (change) => {
      warned = false
      return save(change)
    },
    refuse,
    stopped: () => stopped,
    toast,
  }
  const reset = () =>
    withMenu(menuPage, (tools) =>
      tools.openStepsReset(
        menuPage,
        m,
        totals.map(([key]) => key),
      ),
    )
  // Una copia restaurada trae sus pasos como los dejó: los que otra checklist terminó se
  // marcan ya, como al cargar.
  const restore = (file: File) =>
    withMenu(menuPage, (tools) =>
      tools.restoreBackup(
        file,
        menuPage,
        mine((restored, now) => markFinishedSteps(restored, m, now)),
      ),
    )

  // ---------- lo que hace quien lee ----------
  const menuButton = document.querySelector<HTMLElement>('[data-ck-more]')
  const menu = document.querySelector<HTMLElement>('#ck-more')
  const setMenu = (open: boolean) => {
    menuButton?.setAttribute('aria-expanded', String(open))
    if (menu) menu.hidden = !open
  }

  /**
   * Marca o desmarca el paso. Uno con sus misiones hechas donde aquí no se deshacen no se puede
   * desmarcar (setStep): su casilla vuelve a como estaba y el aviso dice por qué y qué desmarcar.
   */
  function toggleStep(index: number, on: boolean) {
    catchUp()
    const set: ProgressChange = (current, now) => setStep(current, m, index, on, now)
    const still = !on && set(seen(), Date.now()) === seen()
    const block = still ? stepBlock(seen(), m, index, Date.now()) : null
    if (!block) return save(mine(set))
    if (refuse()) return
    render()
    toast(s.stepBlocked(index + 1, block, questName))
  }

  function completeStep(n: number) {
    const index = n - 1
    const was = stepDone(seen(), m, index)
    toggleStep(index, !was)
    if (was || !stepDone(seen(), m, index)) return
    for (const closed of m.closes.get(m.steps[index].id) ?? []) {
      const at = m.index.get(closed)
      if (at !== undefined && !stepDone(seen(), m, at)) toast(s.closedPending(at + 1))
    }
    if (checklistSettings().after === 'stay') return
    // Hecho el paso, se abre el siguiente pendiente después de él, con su fila a la vista.
    if (filter === 'done') setFilter('all')
    const after = m.steps.findIndex((_, at) => at > index && !stepDone(seen(), m, at))
    if (after >= 0) setTimeout(() => pick(after + 1), 260)
  }

  /**
   * Marcar o desmarcar una misión: su ✓ salta y la fila destella al marcarla, y el aviso lo
   * confirma con «Deshacer», que vuelve al progreso de antes mientras nada más haya cambiado (`undoTo`:
   * lo que vuelve se escribe con la hora de ahora y lo que quita deja su marca de borrado).
   */
  function markQuest(hit: HTMLButtonElement) {
    const row = hit.closest<HTMLElement>('.ck-q')
    if (!row) return
    const on = hit.getAttribute('aria-pressed') !== 'true'
    const step = Number(row.dataset.qStep) - 1
    const quest = Number(row.dataset.q)
    // Deshacer vuelve a lo que había justo antes, con lo que otra pestaña guardó hasta entonces.
    catchUp()
    const before = seen()
    const warnedBefore = warned
    save(mine((current, now) => setQuest(current, m, step, quest, on, now)))
    const after = seen()
    if (after === before) return
    row.removeAttribute('data-just')
    if (on && !reduceMotion.matches) {
      void row.offsetWidth
      row.setAttribute('data-just', '')
      // Acabado el destello se quita: un paso que vuelve a mostrarse no lo repite.
      setTimeout(() => row.removeAttribute('data-just'), FLASH_MS)
    }
    // Si no se pudo guardar, el aviso de eso se queda: deshacer tampoco se guardaría.
    if (warned !== warnedBefore) return
    undoPart.prepare()
    toast(s.questMarked(hit.dataset.name ?? '', on), {
      label: s.undo,
      run: () => {
        undoFrom = null
        row.removeAttribute('data-just')
        undoPart.load().then(
          ({ undoTo }) => {
            if (stopped) return
            save(
              mine((current, now) => (seen() === after ? undoTo(current, before, now) : current)),
            )
          },
          () => toast(s.undoFailed),
        )
      },
    })
    undoFrom = after
  }

  function onClick(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null
    if (!target) return
    if (!target.closest('.ck-tools')) setMenu(false)
    const hit = target.closest<HTMLButtonElement>('[data-q-hit]')
    if (hit) return markQuest(hit)
    const complete = target.closest<HTMLElement>('[data-complete]')
    if (complete) return completeStep(Number(complete.dataset.complete))
    if (target.closest('[data-ck-next]')) {
      const next = nextPending(seen(), m)
      if (next < 0) return
      if (filter === 'done') setFilter('all')
      pick(next + 1)
      return
    }
    const filterButton = target.closest<HTMLElement>('[data-ck-f]')
    if (filterButton) return chooseFilter(filterButton.dataset.ckF as Filter)
    const pre = target.closest<HTMLElement>('[data-ck-pre]')
    if (pre) {
      const on = pre.dataset.ckPre === 'all'
      const keys = $$('[data-pre-check]').map((box) => box.dataset.preCheck ?? '')
      return save((current, now) =>
        keys.reduce((next, key) => setPrereq(next, m, key, on, now), current),
      )
    }
    const cat = target.closest<HTMLElement>('[data-ck-cat]')
    if (cat) {
      category = cat.dataset.ckCat ?? ''
      for (const button of $$('[data-ck-cat]')) {
        button.setAttribute('aria-pressed', String(button === cat))
      }
      return renderItems()
    }
    if (target.closest('[data-ck-more]')) {
      prepareMenu()
      return setMenu(menu?.hidden ?? false)
    }
    const tool = target.closest<HTMLElement>('[data-ck-tool]')
    if (tool) {
      setMenu(false)
      if (tool.dataset.ckTool === 'reset') return reset()
      backup.state()
      return progressDialog('backup')?.showModal()
    }
    if (target.closest('[data-ck-download]')) return backup.download()
  }

  // Como el buscador del Diario: espera a que se deje de escribir.
  let itemTimer: ReturnType<typeof setTimeout> | undefined
  function onInput(event: Event) {
    if (!(event.target instanceof HTMLInputElement) || !event.target.matches('[data-ck-iq]')) return
    clearTimeout(itemTimer)
    itemTimer = setTimeout(renderItems, 140)
  }

  function onChange(event: Event) {
    const box = event.target instanceof HTMLInputElement ? event.target : null
    if (!box) return
    // Lo que se quiso: guardar puede repintar la casilla antes de leerla.
    const on = box.checked
    const { stepCheck, preCheck, ckSoul, own } = box.dataset
    if (stepCheck) return toggleStep(Number(stepCheck) - 1, on)
    if (preCheck) return save((current, now) => setPrereq(current, m, preCheck, on, now))
    if (ckSoul) return save((current, now) => setSoul(current, Number(ckSoul), on, now))
    if (own) {
      if (on) return save((current, now) => setOwned(current, [own], true, now))
      // Desmarcar quita lo que lo hace conseguido. Si estaba marcado entero (una copia, la
      // checklist antigua), sigue conseguido en los demás pasos que lo piden.
      const [key, stepId] = ownedParts(own)
      const others = askedIn(key).flatMap((n) => {
        const other = stepIdOf(n)
        return other && other !== stepId ? [`${key}#${other}`] : []
      })
      return save((current, now) => {
        const next = setOwned(current, [own], false, now)
        if (!current.owned[key]) return next
        return setOwned(setOwned(next, [key], false, now), others, true, now)
      })
    }
    const slot = box.closest<HTMLElement>('[data-ck-slot]')
    if (slot) {
      const key = slot.dataset.ckSlot ?? ''
      const steps = (slot.dataset.steps ?? '').split(' ').map(Number)
      return save((current, now) => {
        const parts = steps.flatMap((n) => {
          const id = stepIdOf(n)
          return id && !partUsed(current, m, n, pres(slot.dataset.pre)) ? [`${key}#${id}`] : []
        })
        // Al desmarcarlo, también lo marcado entero (una copia o la checklist antigua).
        return setOwned(current, on ? parts : [...parts, key], on, now)
      })
    }
    if (box.hasAttribute('data-ck-pending')) return renderItems()
    if (box.hasAttribute('data-ck-restore') && box.files?.[0]) {
      restore(box.files[0])
      box.value = ''
    }
  }

  /**
   * «Pendientes» y «Todos» son el ajuste «Pasos hechos»: escogerlos lo cambia, y la isla llama a
   * followDone. «Hechos» es de un momento.
   */
  function chooseFilter(next: Filter) {
    if (next !== 'done') setSettings({ done: next === 'todo' ? 'hide' : 'show' })
    if (filter !== next) setFilter(next)
  }

  function setFilter(next: Filter) {
    filter = next
    for (const button of $$('[data-ck-f]')) {
      button.setAttribute('aria-pressed', String(button.dataset.ckF === next))
    }
    refilter()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && menu && !menu.hidden) {
      setMenu(false)
      menuButton?.focus()
    }
  }

  /** Lo que guardó otra pestaña, otra isla o la sincronización llega sin recargar. */
  function reload() {
    until = sharedUntil()
    settle()
    dropUndo()
    render()
    refilter()
  }

  // El servidor pinta las casillas y botones del progreso desactivados: un clic antes de que
  // llegue este código se perdería. Ya está aquí; render() decide los que siguen bloqueados.
  const enable = (root: ParentNode) => {
    for (const control of $$<HTMLInputElement | HTMLButtonElement>('[data-ck-wait]', root)) {
      control.disabled = false
    }
  }
  enable(document)
  const unwireDialogs = wireProgressDialogs()
  document.addEventListener('click', onClick)
  document.addEventListener('change', onChange)
  document.addEventListener('input', onInput)
  document.addEventListener('keydown', onKeyDown)
  // Con Premium comparte: lo dice /api/me, a veces con la página ya pintada.
  const premiumWatch = new MutationObserver(reload)
  premiumWatch.observe(document.documentElement, { attributeFilter: ['data-premium'] })
  const offCharacter = onCharacterChange(() => who.refresh())
  settle()
  render()
  startStepPart(false)
  if (filter !== 'all') setFilter(filter)
  migrateLegacyKeys()

  /**
   * El progreso de silvestre-checklist en este navegador, una vez por checklist antigua: la
   * migración solo se descarga si hay claves antiguas sin migrar.
   */
  function migrateLegacyKeys() {
    // Sin localStorage no hay claves antiguas que migrar.
    const keys = storedKeys(localStore())
    const own = data.legacy?.prefix?.replace(/:$/, '') ?? null
    if (
      !pendingLegacy(keys, own, live.progress.migrated) ||
      who.locked() ||
      legacyHeld((key) => safeStorage.getItem(key))
    )
      return
    import('@/lib/checklists/progress/legacy')
      .then(({ migrateLegacy }) => {
        const read = (key: string) => safeStorage.getItem(key)
        const now = Date.now()
        const bring = (current: Progress) =>
          migrateLegacy(current, { keys, read, data, now, until })
        // Si se guarda, la vista se entera. Si no cabe, se ve igual y va en la copia de seguridad;
        // la próxima visita lo intenta otra vez.
        if (updateProgress(progressStorage, bring)) return
        live.show(bring)
        render()
        refilter()
      })
      .catch((error: unknown) => console.error(error))
  }

  return {
    next: () => nextPending(seen(), m) + 1,
    followDone: () => setFilter(settingFilter()),
    matches: (n) =>
      filter === 'all' ||
      // El que se está leyendo no se va de la lista al completarlo.
      (filter === 'todo' && n === opened?.()) ||
      (filter === 'done') === stepDone(seen(), m, n - 1),
    emptyText: () => (filter === 'all' ? null : s.filterEmpty[filter]),
    adopt(step) {
      enable(step)
      render()
    },
    destroy() {
      live.stop()
      hush()
      who.destroy()
      road?.destroy()
      stopped = true
      offSettings()
      inStep?.destroy()
      document.removeEventListener('click', onClick)
      clearTimeout(itemTimer)
      document.removeEventListener('change', onChange)
      document.removeEventListener('input', onInput)
      document.removeEventListener('keydown', onKeyDown)
      offCharacter()
      premiumWatch.disconnect()
      unwireDialogs()
    },
  }
}
