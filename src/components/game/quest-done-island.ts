// La isla de «Misiones hechas en toda la web» (QUEST-1..3, DESIGN.md, Quest done control). Solo
// se baja con sesión Premium: la pide AccountButton, que no existe sin sesión, así que a los
// demás no les cuesta ni un byte (el presupuesto de JavaScript de las guías está al límite).
// Fuera de React, como el resto del progreso: busca en la página lo que el servidor marcó y lo
// pinta con el progreso del navegador, el mismo que usan las checklists.
//
// - La guía de una misión: `.qd[data-qdone]`, el botón «Marcar como hecha» del final de la guía
//   con el personaje activo, la marca «✓ Hecha · personaje» junto al título (`.qhead__done`), la
//   barra fija del móvil (`.qdock`), que se esconde al llegar al final (`#fin`) o con la misión hecha,
//   y tu cara en el mapa de la ruta. Si juegas con todo el equipo, lo que dice quest-team.ts.
// - Sus prerrequisitos: `li.row[data-q]` en `.qhead__facts`, la marca de los ya hechos.
// - Un logro y una guía de Dofus: `li.lq__item[data-q]`, un círculo por fila, y «3 de 10
//   misiones hechas» sobre cada lista.
// - El índice de Dofus: `.dgal__cell[data-q]`, la barra de cuánto llevas.
// - El índice de metalogros: `.mt-who`, los logros completos. Va en su propio trozo, que solo
//   baja esa página (src/components/achievement/metalogros-progress.ts).
// - La página de un logro: `.lo__quests`, sus filas, su mapa y lo que falta por reunir, también en
//   su trozo (src/components/achievement/page/achievement-progress.ts); el botón del final y la marca
//   junto al título son los de una guía, con todas sus misiones.
//
// Con la navegación del cliente cambian las páginas: un MutationObserver pinta lo que llega.
// El progreso que escribe otra cosa (una checklist, la sincronización, el cambio de personaje u
// otra pestaña) llega por followProgress.

import { achievementDoneStrings } from '@/components/achievement/page/done-strings'
import { showToast } from '@/components/ui/toast'
import { localStore } from '@/lib/browser-storage/storage'
import {
  activeCharacter,
  onCharacterChange,
  readCharacters,
} from '@/lib/checklists/progress/character'
import { followProgress, type ProgressChange } from '@/lib/checklists/progress/follow'
import { isQuestDone, markQuest } from '@/lib/checklists/progress/quest-done'
import {
  isMarkDone,
  markChange,
  parseQuestMark,
  type QuestMark,
} from '@/lib/checklists/progress/quest-mark'
import { ownEntry, putEntry, type Progress } from '@/lib/checklists/progress/store'

import { readState } from '@/lib/progress-sync/queue'

import { dockHidden, endReached } from './quest-dock'
import { questDoneStrings as s } from './quest-done-strings'
import { onQuestTeam, questTeam } from './quest-team'

const CHECK = '<svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg>'
/** Lo que el servidor marca para la isla. */
const MARKED = '[data-qdone], [data-q], .mt-who'

/** Los trozos que solo baja su página: arrancan en su hueco y devuelven cómo apagarse. */
const PARTS = {
  '.mt-who': () =>
    import('@/components/achievement/metalogros-progress').then((m) => m.startMetalogrosProgress),
  '.lo__body': () =>
    import('@/components/achievement/page/achievement-progress').then(
      (m) => m.startAchievementProgress,
    ),
}
/** Cuántas caras del equipo caben en el botón; si son más, la última deja su sitio a «+N». */
const FACES = 4
/** Las que caben en el móvil. */
const FACES_NARROW = 2

/** Las filas de la tarjeta de un Dofus: «12 34,35», las alternativas con comas. */
const cardRows = (value: string) =>
  value.split(' ').map((row) => parseQuestMark(row.replaceAll(',', ' ')))

/** El título de la guía de `from`: la isla ya no vive dentro de su cabecera, sino en su `main`. */
const questTitle = (from: Element) =>
  (from.closest('main') ?? document).querySelector('.qhead__title')?.textContent ?? ''

/** Si es de la página de un logro, que marca todas sus misiones de una vez. */
const ofAchievement = (from: Element) => from.closest('.lo') !== null

let started = false

/** Lo que la isla hace por los trozos que solo baja su página. */
export interface QuestPage {
  toggle(mark: QuestMark, name: string): void
  /** Lo que marca el botón del final cambió: otra vía del logro. */
  repaint(): void
}

/** Arranca la isla una vez por pestaña; sin localStorage, nada que marcar. */
export function startQuestDone(): void {
  if (started) return
  const storage = localStore()
  if (!storage) return
  started = true
  const live = followProgress(storage, () => reread())
  let who = activeCharacter(readCharacters(storage))
  // El final de la guía llegó a la pantalla: lo avisa el IntersectionObserver de más abajo.
  let atEnd = false
  const has = (id: number) => isQuestDone(live.progress, id)
  const done = (mark: QuestMark) => isMarkDone(mark, has)

  // El aviso de abajo, con «Deshacer».
  const say = (text: string, undo?: () => void) =>
    showToast(text, { action: undo && { label: s.undo, run: undo } })

  /** Lo que marcó el último toque del botón de un logro: de cuál y con qué personaje. */
  let batch: { of: string; ids: number[] } | null = null

  /** Guarda lo que cambia `next` y lo pinta; false si el navegador no deja (y lo dice). */
  const save = (next: ProgressChange) => {
    const saved = live.update(next)
    paint()
    if (!saved) say(s.unsaved)
    return saved
  }

  /**
   * Marca o desmarca una fila o una guía (markChange). Una fila de alternativas marca la
   * primera; la que las pide todas, las que falten.
   */
  const toggle = (mark: QuestMark, name: string, achievement = false) => {
    const { on, ids } = markChange(mark, has)
    // Quitar la marca de un logro que se acaba de completar lo deja como estaba.
    const profile = readState(storage).profile
    const of = `${profile} ${mark.ids.join()}`
    const change = !on && batch?.of === of ? batch.ids : ids
    batch = on && achievement ? { of, ids } : null
    live.refresh()
    const before = live.progress
    const all = (current: Progress, now: number) =>
      change.reduce((p, id) => markQuest(p, id, on, now), current)
    if (!save(all)) return
    const marked = live.progress
    /** La hora de lo que hizo este clic en una misión, si sigue como la dejó. */
    const timeOf = (p: Progress, id: number) =>
      on ? p.quests[id]?.at : p.quests[id] ? undefined : p.gone?.quests[id]
    /** Lo de antes de marcar: conserva los demás cambios y no pisa una edición posterior. */
    const restored = (current: Progress, now: number): Progress => {
      let next = { ...current, quests: { ...current.quests }, steps: { ...current.steps } }
      for (const id of change) {
        const at = timeOf(current, id)
        if (at === undefined || at !== timeOf(marked, id)) return current
        const original = before.quests[id]
        if (!original) {
          const cleared = markQuest(next, id, false, now)
          next = { ...cleared, quests: { ...cleared.quests }, steps: { ...cleared.steps } }
          continue
        }
        next.quests[id] = { ...original, at: now }
        const step = original.by?.s
        if (!step || before.steps[step] === marked.steps[step]) continue
        const old = ownEntry(before.steps, step)
        if (old && ownEntry(current.steps, step)?.at === ownEntry(marked.steps, step)?.at) {
          putEntry(next.steps, step, { ...old, at: now })
        }
      }
      return next
    }
    const texts = achievement ? achievementDoneStrings : s
    say(on ? texts.toastDone(name) : texts.toastUndone(name), () => {
      batch = null
      if (readState(storage).profile !== profile) return
      save(restored)
    })
  }

  /** El botón de la guía: con el personaje activo o, si se juega con todos, con el equipo. */
  const toggleGuide = (mark: QuestMark, from: Element) => {
    const team = questTeam()
    if (team) team.toggle()
    else toggle(mark, questTitle(from), ofAchievement(from))
  }

  // ---------- lo que el servidor dejó en la página ----------
  const enhance = () => {
    for (const box of document.querySelectorAll<HTMLElement>('.qd[data-qdone]:not([data-qd])')) {
      box.dataset.qd = ''
      const mark = () => parseQuestMark(box.dataset.qdone!)
      const button = box.querySelector<HTMLButtonElement>('.qd__btn--on')
      if (!button || mark().ids.length === 0) continue
      button.disabled = false
      // En un logro con vías, lo que marca cambia con la elegida.
      button.addEventListener('click', () => toggleGuide(mark(), box))
    }
    for (const dock of document.querySelectorAll<HTMLElement>(
      '.qdock[data-qdock]:not([data-qd])',
    )) {
      dock.dataset.qd = ''
      const mark = parseQuestMark(dock.dataset.qdock!)
      const button = dock.querySelector<HTMLButtonElement>('.qdock__done')
      if (!button || mark.ids.length === 0) continue
      button.disabled = false
      button.addEventListener('click', () => toggleGuide(mark, dock))
    }
    watchEnd()
    for (const row of document.querySelectorAll<HTMLElement>('.qhead__facts li.row[data-q]')) {
      if (row.querySelector('.qd-mini')) continue
      const mark = document.createElement('span')
      mark.className = 'qd-mini'
      mark.setAttribute('role', 'img')
      mark.setAttribute('aria-label', s.rowDone)
      mark.innerHTML = CHECK
      row.append(mark)
    }
    for (const list of document.querySelectorAll<HTMLElement>('.lq__list:not([data-qd])')) {
      const rows = list.querySelectorAll<HTMLElement>(':scope > li[data-q]')
      if (rows.length === 0) continue
      list.dataset.qd = ''
      const sum = document.createElement('p')
      sum.className = 'lq-sum'
      list.before(sum)
      for (const row of rows) {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'lq-done'
        button.innerHTML = `<span class="qd__ck" aria-hidden="true">${CHECK}</span>`
        const name = row.querySelector('.lq__t')?.textContent ?? ''
        button.addEventListener('click', () => toggle(parseQuestMark(row.dataset.q!), name))
        row.append(button)
      }
    }
    for (const cell of document.querySelectorAll<HTMLElement>('.dgal__cell[data-q]')) {
      const card = cell.querySelector('.dgal__txt')
      if (!card || card.querySelector('.dgal__done')) continue
      const bar = document.createElement('span')
      bar.className = 'dgal__done'
      bar.innerHTML = '<span class="dgal__done-bar"></span><span class="dgal__done-p"></span>'
      card.append(bar)
    }
  }

  // ---------- lo que va en su propio trozo ----------
  interface Part {
    host: HTMLElement
    stop?: () => void
  }
  const parts = new Map<string, Part>()
  const dropGone = () => {
    for (const [selector, { host, stop }] of parts) {
      if (host.isConnected) continue
      stop?.()
      parts.delete(selector)
    }
  }
  const enhanceParts = () => {
    dropGone()
    for (const [selector, load] of Object.entries(PARTS)) {
      const host = document.querySelector<HTMLElement>(selector)
      if (!host || parts.has(selector)) continue
      const own: Part = { host }
      parts.set(selector, own)
      void load().then((start) => {
        // La página pudo cambiar mientras llegaba.
        if (parts.get(selector) === own && host.isConnected) own.stop = start(host, page)
      })
    }
  }

  // ---------- el estado, cada vez que cambia el progreso ----------
  const paint = () => {
    const team = questTeam()
    for (const box of document.querySelectorAll<HTMLElement>('.qd[data-qd]')) {
      const on = team ? team.done : done(parseQuestMark(box.dataset.qdone!))
      const button = box.querySelector<HTMLButtonElement>('.qd__btn--on')
      const name = questTitle(box)
      if (!button) continue
      button.setAttribute('aria-pressed', String(on))
      const texts = ofAchievement(box) ? achievementDoneStrings : s
      const label = on ? texts.unmarkLabel(name) : texts.markLabel(name)
      button.setAttribute('aria-label', team ? team.label : label)
      const mark = ofAchievement(box)
        ? achievementDoneStrings.mark(parseQuestMark(box.dataset.qdone!).rows.length)
        : s.mark
      button.querySelector('.qd__t')!.textContent = team ? team.text : on ? texts.done : mark
      paintWho(box.querySelector<HTMLElement>('.qd__who'))
    }
    // «✓ Hecha · Lin» junto al título, con la misión hecha, y la barra del móvil.
    const questDone =
      team?.done ??
      [...document.querySelectorAll<HTMLElement>('.qd[data-qdone]')].some((box) =>
        done(parseQuestMark(box.dataset.qdone!)),
      )
    for (const tag of document.querySelectorAll<HTMLElement>('.qhead__done')) {
      tag.hidden = !questDone
      tag.querySelector('.qhead__done-t')!.textContent = team
        ? team.tag
        : (ofAchievement(tag) ? achievementDoneStrings : s).tag(who?.name ?? null)
    }
    for (const dock of document.querySelectorAll<HTMLElement>('.qdock[data-qd]')) {
      const button = dock.querySelector<HTMLButtonElement>('.qdock__done')
      button?.setAttribute('aria-pressed', String(questDone))
      button?.setAttribute('aria-label', s.dockLabel)
      paintWho(dock.querySelector<HTMLElement>('.qdock__who'))
      dock.toggleAttribute('data-off', dockHidden({ endReached: atEnd, done: questDone }))
    }
    paintRoute()
    for (const row of document.querySelectorAll<HTMLElement>('.qhead__facts li.row[data-q]')) {
      const mark = row.querySelector<HTMLElement>('.qd-mini')
      if (mark) mark.hidden = !done(parseQuestMark(row.dataset.q!))
    }
    for (const list of document.querySelectorAll<HTMLElement>('.lq__list[data-qd]')) {
      const rows = [...list.querySelectorAll<HTMLElement>(':scope > li[data-q]')]
      let count = 0
      for (const row of rows) {
        const on = done(parseQuestMark(row.dataset.q!))
        if (on) count += 1
        row.toggleAttribute('data-done', on)
        const button = row.querySelector('.lq-done')
        const name = row.querySelector('.lq__t')?.textContent ?? ''
        button?.setAttribute('aria-pressed', String(on))
        button?.setAttribute('aria-label', on ? s.unmarkLabel(name) : s.markLabel(name))
      }
      const sum = list.previousElementSibling
      if (sum?.classList.contains('lq-sum')) fillSummary(sum as HTMLElement, count, rows.length)
    }
    for (const cell of document.querySelectorAll<HTMLElement>('.dgal__cell[data-q]')) {
      const rows = cardRows(cell.dataset.q!)
      const count = rows.filter(done).length
      const pct = Math.round((count / rows.length) * 100)
      const bar = cell.querySelector<HTMLElement>('.dgal__done')
      if (!bar) continue
      bar.style.setProperty('--ratio', String(count / rows.length))
      bar.setAttribute('aria-label', s.cardLabel(pct))
      bar.setAttribute('role', 'img')
      bar.querySelector('.dgal__done-p')!.textContent = pct === 100 ? s.complete : s.percent(pct)
    }
  }

  const headOf = (src: string) => {
    const img = document.createElement('img')
    img.src = src
    img.alt = ''
    img.width = 28
    img.height = 28
    return img
  }

  /**
   * Para quién se marca: la cabeza y el nombre del personaje activo (sin él, sin sincronizar, nada)
   * o, con todo el equipo, las caras de a quién le falta y cuántos más son.
   */
  const paintWho = (el: HTMLElement | null) => {
    if (!el) return
    const team = questTeam()
    el.hidden = !team && !who
    const faces = team?.faces ?? (who ? [who] : [])
    const shown = faces.length > FACES ? FACES - 1 : FACES
    const heads = faces.slice(0, shown).flatMap((c) => (c.head ? [headOf(c.head)] : []))
    el.toggleAttribute('data-team', team !== null)
    const name = document.createElement('span')
    if (who && !team) {
      name.textContent = who.name
      // Un nombre largo se corta con puntos suspensivos; el title lo lleva entero (UX-05).
      name.title = who.name
    }
    const more = (seen: number, css: string) => {
      if (!team || faces.length <= seen) return []
      const count = document.createElement('span')
      count.className = css
      count.textContent = `+${faces.length - seen}`
      return [count]
    }
    // En el móvil caben menos caras, con su propia cuenta (guide-who.css).
    el.replaceChildren(
      ...heads,
      ...(name.textContent ? [name] : []),
      ...more(shown, 'qd__more'),
      ...more(FACES_NARROW, 'qd__more qd__more--narrow'),
    )
  }

  /** En el mapa de la ruta vas tú; con todo el equipo, el primero al que le falta. */
  const paintRoute = () => {
    const you = document.querySelector<HTMLImageElement>('.qroute__you img')
    const src = (questTeam()?.faces[0] ?? who)?.head
    if (you && src && you.getAttribute('src') !== src) you.src = src
  }

  // El final de la guía (`#fin`): la barra del móvil se esconde mientras se ve o ya se pasó.
  let watched: Element | null = null
  const watchEnd = () => {
    const end = document.getElementById('fin')
    if (!end || end === watched || typeof IntersectionObserver === 'undefined') return
    watched = end
    // Un lote puede traer varias entradas de la tarjeta (un salto rápido): vale la última.
    new IntersectionObserver((entries) => {
      const entry = entries.at(-1)
      if (!entry) return
      atEnd = endReached({
        isIntersecting: entry.isIntersecting,
        top: entry.boundingClientRect.top,
      })
      paint()
    }).observe(end)
  }

  /** Lo que un trozo le pide a la isla. */
  const page = { toggle, repaint: () => paint() }
  const refresh = () => {
    enhance()
    enhanceParts()
    paint()
  }
  refresh()

  // Lo que llega con la navegación del cliente, una vez por fotograma. Solo lo que trae algo
  // que marcar: lo que pinta la isla no lleva estos atributos, así que no se llama a sí misma.
  let queued = false
  const marked = (node: Node) =>
    node instanceof Element && (node.matches(MARKED) || node.querySelector(MARKED) !== null)
  new MutationObserver((records) => {
    // Fuera de su página, un trozo se apaga aunque la nueva no traiga misiones.
    dropGone()
    if (queued || !records.some((record) => [...record.addedNodes].some(marked))) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      refresh()
    })
  }).observe(document.body, { childList: true, subtree: true })

  const reread = () => {
    live.refresh()
    who = activeCharacter(readCharacters(storage))
    paint()
  }
  onCharacterChange(reread)
  onQuestTeam(paint)
}

/** «3 de 10 misiones hechas», su barra y su porcentaje. */
function fillSummary(sum: HTMLElement, count: number, total: number) {
  const pct = total ? Math.round((count / total) * 100) : 0
  const [n, rest] = s.summary(count, total)
  sum.replaceChildren()
  const text = document.createElement('span')
  text.className = 'lq-sum__t'
  const strong = document.createElement('b')
  strong.textContent = n
  text.append(strong, rest)
  const bar = document.createElement('span')
  bar.className = 'lq-sum__bar'
  bar.style.setProperty('--ratio', String(total ? count / total : 0))
  bar.setAttribute('aria-hidden', 'true')
  const value = document.createElement('span')
  value.className = 'lq-sum__p'
  value.textContent = s.percent(pct)
  value.setAttribute('aria-hidden', 'true')
  sum.append(text, bar, value)
}
