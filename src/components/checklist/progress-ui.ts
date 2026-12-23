// El progreso en la página de una checklist: lee y guarda ta-web:progress (con el motor de
// src/lib/checklists/progress/) y pinta lo marcado sobre el HTML del servidor: las casillas de
// los pasos, las misiones, los prerrequisitos y los objetos, la franja con el porcentaje, los
// filtros Pendientes y Hechos, la copia de seguridad y el reinicio. Lo usa ChecklistIsland.
import {
  checklistModel,
  markFinishedSteps,
  nextPending,
  ownedInChecklist,
  progressPct,
  questState,
  resetChecklist,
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
  openProgress,
  PROGRESS_KEY,
  type Progress,
} from '@/lib/checklists/progress/store'
import { CHARACTER_KEY, activeReadOnly } from '@/lib/checklists/progress/character'
import { legacyHeld, pendingLegacy } from '@/lib/checklists/progress/legacy-keys'
import { setSoul } from '@/lib/checklists/progress/souls'
import { undoTo } from '@/lib/checklists/progress/undo'
import type { ChecklistIslandData } from '@/lib/checklists/page'
import { fold } from '@/lib/text/fold'

import {
  closeOnOutsideClick,
  createBackup,
  createToast,
  paintProgressState,
  progressDialog,
  progressStorage,
  safeStorage,
} from './progress-shared'
import { startCharacterUi } from './character-ui'
import { progressStrings as s } from './progress-strings'
import { startRoad } from './road-ui'

type Filter = 'todo' | 'done' | 'all'

const SOON_STEPS = 5

export interface ProgressUi {
  /** Si el paso N pasa el filtro Pendientes, Hechos o Todos. */
  matches(n: number): boolean
  /** Lo que dice la lista vacía por el filtro, o null con Todos. */
  emptyText(): string | null
  /** Vuelve a leer lo guardado (lo cambió otra pestaña o la migración) y lo pinta. */
  reload(): void
  /** Un paso que acaba de llegar del servidor: enciende sus controles y pinta lo guardado. */
  adopt(step: HTMLElement): void
  destroy(): void
}

interface Options {
  /** Abre el paso N al lado de la lista (o en la hoja del móvil). */
  pick(n: number): void
  /** Vuelve a aplicar el buscador y el filtro a la lista. */
  refilter(): void
}

/** Lo que dura el destello de una misión recién marcada (`ck-q-flash`, checklist.css). */
const FLASH_MS = 700

const $$ = <T extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [
  ...root.querySelectorAll<T>(selector),
]

export function startProgress(data: ChecklistIslandData, { pick, refilter }: Options): ProgressUi {
  const m = checklistModel(data)
  const stored = openProgress(progressStorage)
  let progress: Progress = settled(stored.initial)
  /** El progreso que hay pintado. */
  let painted = progress
  let filter: Filter = 'all'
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
  const { show: toast, hide: hideToast, clear: clearToast } = createToast()
  // «Progreso de [personaje]» con varios personajes (PREM-1).
  const who = startCharacterUi({ onUnhandled: () => toast(s.character.signIn) })
  /** El progreso al que vuelve el «Deshacer» del aviso; null sin aviso que deshaga. */
  let undoFrom: Progress | null = null
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  // El camino de Dofus del rush; null en una checklist de un solo Dofus.
  const road = startRoad()

  /**
   * Lo leído, con los pasos que otra checklist dejó con todo terminado ya marcados aquí
   * (markFinishedSteps), y guardado si cambió.
   */
  function settled(read: Progress) {
    const next = markFinishedSteps(read, m, Date.now())
    // Un personaje de solo ver no guarda nada: lo deducido se pinta pero no se escribe.
    if (next !== read && !activeReadOnly(safeStorage)) stored.write(next)
    return next
  }

  /** Antes de cambiar algo: lo que otra pestaña guardó y esta aún no sabe (openProgress). */
  function catchUp() {
    const now = stored.changed()
    if (now) progress = settled(now)
  }

  /** Si el progreso ya no es el que dejó la misión marcada, su «Deshacer» se va con el aviso. */
  function dropUndo() {
    if (undoFrom && progress !== undoFrom) {
      undoFrom = null
      hideToast()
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

  function repaint(animate = false) {
    render(animate)
    if (filter !== 'all') refilter()
  }

  /** Guarda y pinta; false si no quedó guardado, y se dice (sin sitio, solo la primera vez). */
  function save(next: Progress): boolean {
    if (next === progress) {
      if (progress !== painted) repaint()
      return true
    }
    if (refuse()) return false
    progress = next
    dropUndo()
    const saved = stored.write(progress)
    if (!saved && !warned) {
      warned = true
      toast(s.notSaved)
    }
    repaint(true)
    return saved
  }

  const ownedKey = (key: string, stepId?: string) =>
    Boolean(progress.owned[key] || (stepId && progress.owned[`${key}#${stepId}`]))

  /** Los pasos que piden un objeto (0: los prerrequisitos), estén o no en la página. */
  const askedIn = (key: string): number[] => {
    const item = data.items?.find(([other]) => other === key)
    return item ? [...item[1], ...item[3]] : []
  }
  /** Lo que suma Objetos, esté o no en la página: sin lo que solo hace falta tener. */
  const totals = (data.items ?? []).filter(([, steps]) => steps.length)
  const owned = ([key, steps, prereqs]: (typeof totals)[number]) =>
    steps.every((n) => partUsed(progress, m, n, prereqs) || ownedKey(key, stepIdOf(n)))
  /** Los prerrequisitos que gastan un objeto, de su data-pre («l11 l4»). */
  const pres = (value?: string) => (value ? value.split(' ').filter(Boolean) : [])
  /** La parte del paso n (0: los prerrequisitos) ya se gastó (partUsed del motor). */
  const used = (n: number, pre?: string) => partUsed(progress, m, n, pres(pre))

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
      box.checked = Object.hasOwn(progress.souls, box.dataset.ckSoul ?? '')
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
          : stepDone(progress, m, m.index.get(stepId ?? '') ?? -1)
      box.checked = spent || ownedKey(key, stepId)
      box.disabled = spent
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
        box.disabled = spent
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
    painted = progress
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
  }

  // ---------- la copia de seguridad y el reinicio ----------
  // Una copia restaurada trae sus pasos como los dejó: los que otra checklist terminó se
  // marcan ya, como al cargar.
  const backup = createBackup({
    get: () => {
      reload()
      return progress
    },
    save: (restored) => {
      catchUp()
      warned = false
      return save(markFinishedSteps(restored, m, Date.now()))
    },
    toast,
  })

  const wholeKeys = () => totals.map(([key]) => key)

  function openReset() {
    const whole = new Set(wholeKeys())
    const counts = {
      steps: stepsDone(progress, m),
      prereqs: Object.keys(progress.prereqs).filter((key) => key.startsWith(`${m.id}:`)).length,
      owned: Object.keys(progress.owned).filter((key) => ownedInChecklist(key, m, whole)).length,
    }
    for (const el of $$('[data-ck-reset-count]')) {
      el.textContent = s.resetCount(counts[el.dataset.ckResetCount as keyof typeof counts])
    }
    const reset = progressDialog('reset')
    if (!reset) return
    // Sin esto, cerrar con Escape o fuera del diálogo dejaría el «reset» de la vez anterior.
    reset.returnValue = ''
    reset.showModal()
  }

  function onResetClose(this: HTMLDialogElement) {
    if (this.returnValue !== 'reset') return
    const chosen = (key: string) =>
      document.querySelector<HTMLInputElement>(`[data-ck-reset="${key}"]`)?.checked ?? false
    catchUp()
    save(
      resetChecklist(
        progress,
        m,
        { steps: chosen('steps'), prereqs: chosen('prereqs'), owned: chosen('owned') },
        wholeKeys(),
        Date.now(),
      ),
    )
    toast(s.resetDone)
  }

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
    const next = setStep(progress, m, index, on, Date.now())
    const block = next === progress && !on ? stepBlock(progress, m, index, Date.now()) : null
    if (!block) return save(next)
    if (refuse()) return
    render()
    toast(s.stepBlocked(index + 1, block, questName))
  }

  function completeStep(n: number) {
    const index = n - 1
    const was = stepDone(progress, m, index)
    toggleStep(index, !was)
    if (was || !stepDone(progress, m, index)) return
    for (const closed of m.closes.get(m.steps[index].id) ?? []) {
      const at = m.index.get(closed)
      if (at !== undefined && !stepDone(progress, m, at)) toast(s.closedPending(at + 1))
    }
    // Hecho el paso, se abre el siguiente pendiente después de él, con su fila a la vista.
    if (filter === 'done') setFilter('all')
    const after = m.steps.findIndex((_, at) => at > index && !stepDone(progress, m, at))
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
    catchUp()
    const before = progress
    const warnedBefore = warned
    save(
      setQuest(progress, m, Number(row.dataset.qStep) - 1, Number(row.dataset.q), on, Date.now()),
    )
    const after = progress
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
    toast(s.questMarked(hit.dataset.name ?? '', on), {
      label: s.undo,
      run: () => {
        undoFrom = null
        row.removeAttribute('data-just')
        catchUp()
        save(progress === after ? undoTo(progress, before, Date.now()) : progress)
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
      const next = nextPending(progress, m)
      if (next < 0) return
      if (filter === 'done') setFilter('all')
      pick(next + 1)
      return
    }
    const filterButton = target.closest<HTMLElement>('[data-ck-f]')
    if (filterButton) return setFilter(filterButton.dataset.ckF as Filter)
    const pre = target.closest<HTMLElement>('[data-ck-pre]')
    if (pre) {
      const on = pre.dataset.ckPre === 'all'
      catchUp()
      let next = progress
      for (const box of $$<HTMLInputElement>('[data-pre-check]')) {
        next = setPrereq(next, m, box.dataset.preCheck ?? '', on, Date.now())
      }
      return save(next)
    }
    const cat = target.closest<HTMLElement>('[data-ck-cat]')
    if (cat) {
      category = cat.dataset.ckCat ?? ''
      for (const button of $$('[data-ck-cat]')) {
        button.setAttribute('aria-pressed', String(button === cat))
      }
      return renderItems()
    }
    if (target.closest('[data-ck-more]')) return setMenu(menu?.hidden ?? false)
    const tool = target.closest<HTMLElement>('[data-ck-tool]')
    if (tool) {
      setMenu(false)
      if (tool.dataset.ckTool === 'reset') return openReset()
      backup.state()
      return progressDialog('backup')?.showModal()
    }
    if (target.closest('[data-ck-dialog-close]')) return target.closest('dialog')?.close()
    if (target.closest('[data-ck-download]')) return backup.download()
    closeOnOutsideClick(target, event)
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
    const now = Date.now()
    if (box.dataset.stepCheck) {
      return toggleStep(Number(box.dataset.stepCheck) - 1, box.checked)
    }
    if (box.dataset.preCheck) {
      catchUp()
      return save(setPrereq(progress, m, box.dataset.preCheck, box.checked, now))
    }
    if (box.dataset.ckSoul) {
      catchUp()
      return save(setSoul(progress, Number(box.dataset.ckSoul), box.checked, now))
    }
    if (box.dataset.own) {
      catchUp()
      if (box.checked) return save(setOwned(progress, [box.dataset.own], true, now))
      // Desmarcar quita lo que lo hace conseguido. Si estaba marcado entero (una copia, la
      // checklist antigua), sigue conseguido en los demás pasos que lo piden.
      const [key, stepId] = ownedParts(box.dataset.own)
      let next = setOwned(progress, [box.dataset.own], false, now)
      if (progress.owned[key]) {
        const others = askedIn(key).flatMap((n) => {
          const other = stepIdOf(n)
          return other && other !== stepId ? [`${key}#${other}`] : []
        })
        next = setOwned(setOwned(next, [key], false, now), others, true, now)
      }
      return save(next)
    }
    const slot = box.closest<HTMLElement>('[data-ck-slot]')
    if (slot) {
      catchUp()
      const key = slot.dataset.ckSlot ?? ''
      const steps = (slot.dataset.steps ?? '').split(' ').map(Number)
      const parts = steps.flatMap((n) => {
        const id = stepIdOf(n)
        return id && !used(n, slot.dataset.pre) ? [`${key}#${id}`] : []
      })
      // Al desmarcarlo, también lo marcado entero (una copia o la checklist antigua).
      return save(setOwned(progress, box.checked ? parts : [...parts, key], box.checked, now))
    }
    if (box.hasAttribute('data-ck-pending')) return renderItems()
    if (box.hasAttribute('data-ck-restore') && box.files?.[0]) {
      void backup.restore(box.files[0])
      box.value = ''
    }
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

  // Lo que guarda otra pestaña (otra checklist) llega sin recargar.
  function onStorage(event: StorageEvent) {
    if (event.key === CHARACTER_KEY || event.key === null) who.refresh()
    if (event.key !== PROGRESS_KEY && event.key !== null) return
    reload()
  }

  // Una página que vuelve de la caché de «atrás» no recibió los avisos de las demás.
  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) reload()
  }

  function reload() {
    catchUp()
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
  const resetDialog = progressDialog('reset')
  document.addEventListener('click', onClick)
  document.addEventListener('change', onChange)
  document.addEventListener('input', onInput)
  document.addEventListener('keydown', onKeyDown)
  window.addEventListener('storage', onStorage)
  window.addEventListener('pageshow', onPageShow)
  resetDialog?.addEventListener('close', onResetClose)
  render()
  migrateLegacyKeys()

  /**
   * El progreso de silvestre-checklist en este navegador, una vez por checklist antigua: la
   * migración solo se descarga si hay claves antiguas sin migrar.
   */
  function migrateLegacyKeys() {
    let keys: string[] = []
    try {
      keys = Object.keys(window.localStorage)
    } catch {
      // Sin localStorage no hay claves antiguas que migrar.
      return
    }
    const own = data.legacy?.prefix?.replace(/:$/, '') ?? null
    if (
      !pendingLegacy(keys, own, progress.migrated) ||
      who.locked() ||
      legacyHeld((key) => safeStorage.getItem(key))
    )
      return
    import('@/lib/checklists/progress/legacy')
      .then(({ migrateLegacy }) => {
        catchUp()
        const next = migrateLegacy(progress, {
          keys,
          read: (key) => safeStorage.getItem(key),
          data,
          now: Date.now(),
        })
        if (next === progress || !stored.write(next)) return
        progress = settled(next)
        reload()
      })
      .catch((error: unknown) => console.error(error))
  }

  return {
    matches: (n) => filter === 'all' || (filter === 'done') === stepDone(progress, m, n - 1),
    emptyText: () => (filter === 'all' ? null : s.filterEmpty[filter]),
    reload,
    adopt(step) {
      enable(step)
      render()
    },
    destroy() {
      clearToast()
      who.destroy()
      road?.destroy()
      document.removeEventListener('click', onClick)
      clearTimeout(itemTimer)
      document.removeEventListener('change', onChange)
      document.removeEventListener('input', onInput)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', onPageShow)
      resetDialog?.removeEventListener('close', onResetClose)
    },
  }
}
