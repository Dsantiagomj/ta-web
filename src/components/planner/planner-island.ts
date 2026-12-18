// La isla del Planificador de Dofus (PREM-10, DESIGN.md, Dofus planner). Fuera de React, como
// las demás del progreso: las tarjetas las pinta el servidor (PlannerCards) y esto les da el
// estado (elegida o no, «Te faltan N de M») y dibuja la ruta con `planRoute`.
//
// - Lo elegido y las mazmorras hechas se guardan por personaje (`ta-web:planner:<id>`).
// - Marcar una misión escribe lo mismo que en toda la web (`markQuest`, `ta-web:progress`), con
//   el aviso «hecha» y «Deshacer» de las guías.
// - Se vuelve a calcular al elegir, con cada guardado del progreso y al cambiar de personaje.
// - Las filas no llevan `data-q`: ese atributo lo busca la isla de «Misiones hechas» y les
//   pondría sus propios botones.

import {
  activeCharacter,
  activeReadOnly,
  CHARACTER_KEY,
  PICK_CHARACTER_EVENT,
  readCharacters,
} from '@/lib/checklists/progress/character'
import { isQuestDone, markQuest } from '@/lib/checklists/progress/quest-done'
import {
  onProgressWrite,
  PROGRESS_KEY,
  readProgress,
  writeProgress,
  type Progress,
} from '@/lib/checklists/progress/store'
import {
  dofusLeft,
  doneInPicked,
  joinList,
  leftLabel,
  mergePicks,
  parseState,
  plannerKey,
  questCount,
  runId,
  shortDungeon,
  summaryParts,
  type PlannerState,
} from '@/lib/planner/client/logic'
import { plannerStrings as s } from '@/lib/planner/client/strings'
import { planRoute } from '@/lib/planner/route'
import type { PlannerData, PlannerQuest, RouteQuest, RouteStop } from '@/lib/planner/types'

import { smoothUpdate } from '@/components/ui/view-transition'
import type { ImageAsset } from '@/components/ui/types'
import { questDoneStrings as qd } from '@/components/game/quest-done-strings'

const TOAST_MS = 5000
const LEAVE_MS = 420
const VIEW_TYPE = 'planificador'

const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
const PIN =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/></svg>'

// ---------- DOM ----------

type Child = Node | string | null | false | undefined
type Attrs = Record<string, string | boolean | undefined>

/** Crea un elemento; los textos van como nodos de texto, nunca como HTML. */
function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [name, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue
    node.setAttribute(name, value === true ? '' : value)
  }
  for (const child of children) if (child) node.append(child)
  return node
}

/** Un SVG que escribimos nosotros (constantes de arriba), nunca texto de la colección. */
function svg(markup: string): Node {
  const wrap = document.createElement('template')
  wrap.innerHTML = markup
  return wrap.content
}

function picture(image: ImageAsset, alt: string): HTMLElement {
  const img = h('img', {
    src: image.src,
    width: String(image.width),
    height: String(image.height),
    alt,
    loading: 'lazy',
    decoding: 'async',
  })
  if (image.srcSet && image.srcSet.length > 1) {
    img.srcset = image.srcSet.map(({ src, width }) => `${src} ${width}w`).join(', ')
    img.sizes = '128px'
  }
  const pic = h('picture', { class: 'plan-pic' })
  if (image.avif) {
    const source = h('source', { type: 'image/avif' })
    source.srcset =
      image.avifSrcSet && image.avifSrcSet.length > 1
        ? image.avifSrcSet.map(({ src, width }) => `${src} ${width}w`).join(', ')
        : image.avif
    if (image.avifSrcSet && image.avifSrcSet.length > 1) source.sizes = '128px'
    pic.append(source)
  }
  pic.append(img)
  return pic
}

// ---------- la isla ----------

let started = false

/** Arranca el planificador sobre `root` con los datos del servidor; devuelve cómo pararlo. */
export function startPlanner(root: HTMLElement, data: PlannerData): () => void {
  if (started) return () => {}
  let storage: Storage
  try {
    storage = window.localStorage
  } catch {
    return () => {}
  }
  started = true

  const mount = root.querySelector<HTMLElement>('[data-plan-out]')
  const who = root.querySelector<HTMLElement>('[data-plan-who]')
  const grid = root.querySelector<HTMLElement>('[data-plan-grid]')
  if (!mount || !grid) {
    started = false
    return () => {}
  }
  const known = data.dofus.map((dofus) => dofus.slug)
  const dofusBySlug = new Map(data.dofus.map((dofus) => [dofus.slug, dofus]))

  let progress: Progress = readProgress(storage)
  let readOnly = activeReadOnly(storage)
  let characterId = activeCharacter(readCharacters(storage))?.id ?? null
  let state: PlannerState = { picks: [], runs: [] }
  // El Dofus de `?dofus=`: se añade al llegar y de nuevo si el personaje aparece después.
  let arrival: string | null = new URLSearchParams(window.location.search).get('dofus')

  const isDone = (id: number) => isQuestDone(progress, id)

  const saveState = () => {
    try {
      storage.setItem(plannerKey(characterId), JSON.stringify(state))
    } catch {
      // Sin dónde guardar, lo elegido vale mientras la página siga abierta.
    }
  }

  const loadState = () => {
    let raw: string | null = null
    try {
      raw = storage.getItem(plannerKey(characterId))
    } catch {
      // Sin almacenamiento, la ruta empieza sin nada elegido.
    }
    state = parseState(raw)
    const picks = mergePicks(state.picks, arrival, known)
    if (picks !== state.picks) {
      state = { ...state, picks }
      saveState()
    }
  }

  // ---------- el aviso de abajo, con «Deshacer» ----------
  const toast = h('p', { class: 'toast qd-toast', role: 'status' })
  let timer: ReturnType<typeof setTimeout> | undefined
  const say = (text: string, undo?: () => void) => {
    if (!toast.isConnected) document.body.append(toast)
    toast.textContent = text
    if (undo) {
      const button = h('button', { type: 'button', class: 'qd-toast__act' }, qd.undo)
      button.addEventListener('click', () => {
        toast.removeAttribute('data-visible')
        undo()
      })
      toast.append(' ', button)
    }
    toast.setAttribute('data-visible', '')
    clearTimeout(timer)
    timer = setTimeout(() => toast.removeAttribute('data-visible'), TOAST_MS)
  }

  // ---------- las tarjetas ----------
  const paintCards = () => {
    for (const card of grid.querySelectorAll<HTMLElement>('[data-pick]')) {
      const dofus = dofusBySlug.get(card.dataset.pick ?? '')
      if (!dofus) continue
      card.setAttribute('aria-pressed', String(state.picks.includes(dofus.slug)))
      const note = card.querySelector('[data-plan-note]')
      if (note) note.textContent = leftLabel(dofusLeft(dofus.rows, isDone))
    }
    if (who) {
      const name = activeCharacter(readCharacters(storage))?.name
      who.hidden = !name
      who.replaceChildren()
      if (name) {
        who.append(s.pick.whoPrefix, h('b', {}, name))
      }
    }
  }

  // ---------- la ruta ----------
  const questRow = (entry: RouteQuest, n: number, shared: Set<number>): HTMLElement => {
    const quest: PlannerQuest = data.quests[String(entry.id)]!
    const place = quest.npc
      ? [
          quest.npc,
          quest.x != null && quest.y != null
            ? h('span', { class: 'coord' }, svg(PIN), `[${quest.x},${quest.y}]`)
            : null,
        ]
      : [s.route.noPlace]
    const asked = entry.dofus.flatMap((slug) => dofusBySlug.get(slug) ?? [])
    const tags = asked.length
      ? h(
          'span',
          {
            class: 'plan-for',
            role: 'group',
            'aria-label': s.route.forDofus(joinList(asked.map((d) => d.name))),
          },
          ...asked.map((dofus) =>
            dofus.egg
              ? picture(dofus.egg, dofus.name)
              : h('span', { class: 'plan-tag' }, dofus.name),
          ),
        )
      : h('span', { class: 'plan-tag', title: s.route.requirementHint }, s.route.requirement)
    const chips = quest.dungeons.flatMap((id) => data.dungeons[String(id)] ?? [])
    const row = h(
      'li',
      { class: 'lq__item plan-row', 'data-quest': String(quest.id) },
      h('span', { class: 'lq__n', 'aria-hidden': 'true' }, String(n)),
      h(
        'span',
        { class: 'lq__npc', 'aria-hidden': 'true' },
        quest.giver ? picture(quest.giver, '') : null,
      ),
      h(
        'div',
        { class: 'lq__txt' },
        h(
          'p',
          { class: 'lq__t' },
          quest.slug ? h('a', { href: `/${quest.slug}` }, quest.title) : quest.title,
        ),
        h(
          'p',
          { class: 'lq__k' },
          `${quest.level ? s.route.level(quest.level) : s.route.levelNone} · `,
          ...place,
        ),
        h(
          'p',
          { class: 'plan-row__m' },
          tags,
          chips.length > 0 &&
            h(
              'span',
              { class: 'plan-duns-line', role: 'group', 'aria-label': s.route.dungeons },
              ...chips.map((dungeon) =>
                h(
                  'span',
                  { class: shared.has(dungeon.id) ? 'plan-dun plan-dun--on' : 'plan-dun' },
                  shortDungeon(dungeon.name),
                ),
              ),
            ),
        ),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'lq-done',
          'aria-pressed': 'false',
          'aria-label': qd.markLabel(quest.title),
          'data-plan-done': String(quest.id),
          disabled: readOnly,
        },
        h('span', { class: 'qd__ck', 'aria-hidden': 'true' }, svg(CHECK)),
      ),
    )
    return row
  }

  const dungeonStop = (
    stop: Extract<RouteStop, { kind: 'dungeons' }>,
    index: number,
    counter: { n: number },
  ): HTMLElement => {
    const shared = new Set(stop.runs.map((run) => run.dungeon))
    const names = stop.runs.map((run) => data.dungeons[String(run.dungeon)]?.name ?? '')
    const saved = stop.runs.reduce((sum, run) => sum + run.quests.length - 1, 0)
    const rows = stop.quests.map((entry) => questRow(entry, ++counter.n, shared))
    const runs = stop.runs.map((run) => {
      const dungeon = data.dungeons[String(run.dungeon)]
      const name = dungeon?.name ?? ''
      const id = runId(run.quests, run.dungeon)
      const titles = run.quests.map((q) => data.quests[String(q)]?.title ?? '')
      return h(
        'li',
        { class: 'plan-run' },
        h(
          'span',
          { class: 'plan-run__boss', 'aria-hidden': 'true' },
          dungeon?.boss ? picture(dungeon.boss, '') : null,
        ),
        h(
          'div',
          { class: 'plan-run__txt' },
          h('p', { class: 'plan-run__t' }, name),
          h('p', { class: 'plan-run__k' }, s.route.runLine(run.quests.length, joinList(titles))),
        ),
        h(
          'button',
          {
            type: 'button',
            class: 'lq-done',
            'aria-pressed': String(state.runs.includes(id)),
            'aria-label': s.route.runDone(name),
            'data-plan-run': id,
          },
          h('span', { class: 'qd__ck', 'aria-hidden': 'true' }, svg(CHECK)),
        ),
      )
    })
    const step = (n: number, text: string) =>
      h(
        'p',
        { class: 'plan-step' },
        h('span', { class: 'plan-step__n', 'aria-hidden': 'true' }, String(n)),
        text,
      )
    return h(
      'li',
      { class: 'plan-stop plan-stop--dun' },
      h(
        'div',
        { class: 'plan-stop__h' },
        h('span', { class: 'plan-stop__n' }, `${s.route.stop(index + 1)} · ${s.route.together}`),
        h('h3', { class: 'plan-stop__t' }, joinList(names.map(shortDungeon))),
        h('span', { class: 'plan-stop__c' }, s.route.saves(saved)),
      ),
      step(1, s.route.step1),
      h('ol', { class: 'lq__list', role: 'list' }, ...rows),
      step(2, s.route.step2),
      h('ul', { class: 'plan-runs', role: 'list' }, ...runs),
      step(3, s.route.step3),
    )
  }

  const zoneStop = (
    stop: Extract<RouteStop, { kind: 'zone' }>,
    index: number,
    counter: { n: number },
  ): HTMLElement =>
    h(
      'li',
      { class: 'plan-stop' },
      h(
        'div',
        { class: 'plan-stop__h' },
        h(
          'h3',
          { class: 'plan-stop__t' },
          h('span', { class: 'plan-stop__n' }, s.route.stop(index + 1)),
          h('span', { class: 'plan-sr' }, ' · '),
          stop.zone ?? s.route.noPlace,
        ),
        h('span', { class: 'plan-stop__c' }, questCount(stop.quests.length)),
      ),
      h(
        'ol',
        { class: 'lq__list', role: 'list' },
        ...stop.quests.map((entry) => questRow(entry, ++counter.n, new Set())),
      ),
    )

  const doneList = (): HTMLElement | null => {
    const ids = doneInPicked(data, state.picks, isDone)
    if (ids.length === 0) return null
    return h(
      'details',
      { class: 'plan-did' },
      h('summary', {}, s.route.did(ids.length)),
      h(
        'ul',
        { role: 'list' },
        ...ids.map((id) => {
          const quest = data.quests[String(id)]
          if (!quest) return null
          return h(
            'li',
            {},
            quest.slug ? h('a', { href: `/${quest.slug}` }, quest.title) : quest.title,
            h(
              'button',
              {
                type: 'button',
                class: 'plan-undo',
                'data-plan-undo': String(id),
                'aria-label': s.route.undoLabel(quest.title),
                disabled: readOnly,
              },
              s.route.undo,
            ),
          )
        }),
      ),
    )
  }

  const draw = () => {
    paintCards()
    const out: Node[] = []
    if (state.picks.length === 0) {
      out.push(h('p', { class: 'plan-empty' }, s.route.nonePicked))
    } else {
      const route = planRoute(data, state.picks, isDone)
      if (route.total === 0) {
        out.push(h('p', { class: 'plan-empty' }, s.route.nothingLeft))
      } else {
        const parts = summaryParts({
          total: route.total,
          stops: route.stops.length,
          saved: route.saved,
        })
        out.push(
          h(
            'p',
            { class: 'plan-sum' },
            h('b', {}, parts.quests),
            s.route.sumIn,
            h('b', {}, parts.stops),
            parts.saved && s.route.sumSaved,
            parts.saved && h('b', {}, parts.saved),
            s.route.sumEnd,
          ),
        )
        const counter = { n: 0 }
        out.push(
          h(
            'ol',
            { class: 'plan-stops', role: 'list' },
            ...route.stops.map((stop, index) =>
              stop.kind === 'dungeons'
                ? dungeonStop(stop, index, counter)
                : zoneStop(stop, index, counter),
            ),
          ),
        )
      }
      const done = doneList()
      if (done) out.push(done)
    }
    mount.replaceChildren(...out)
  }

  /** Dibuja ya, o dentro de una transición de vista cuando lo pidió el lector. */
  const render = (smooth = false) => {
    if (smooth) smoothUpdate(draw, VIEW_TYPE)
    else draw()
  }

  // ---------- acciones ----------
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let holding = false

  /** Guarda el progreso con la misión marcada o no; false si no se pudo. */
  const mark = (id: number, on: boolean) => {
    const next = markQuest(progress, id, on, Date.now())
    if (next === progress) return true
    if (!writeProgress(storage, next)) {
      say(qd.unsaved)
      return false
    }
    progress = next
    return true
  }

  const done = (button: HTMLElement) => {
    const id = Number(button.dataset.planDone)
    const quest = data.quests[String(id)]
    if (!quest || readOnly) return
    const row = button.closest<HTMLElement>('.plan-row')
    // La fila se va con su animación y recién entonces se recalcula la ruta.
    holding = !reducedMotion()
    if (!mark(id, true)) {
      holding = false
      return
    }
    button.setAttribute('aria-pressed', 'true')
    row?.setAttribute('data-leaving', '')
    say(qd.toastDone(quest.title), () => {
      mark(id, false)
      render(true)
    })
    window.setTimeout(
      () => {
        holding = false
        render()
      },
      holding ? LEAVE_MS : 0,
    )
  }

  const pick = (slug: string) => {
    const picks = state.picks.includes(slug)
      ? state.picks.filter((item) => item !== slug)
      : [...state.picks, slug]
    // Lo que el lector decide pesa más que el `?dofus=` con el que llegó.
    arrival = null
    state = { ...state, picks }
    saveState()
    render(true)
  }

  const toggleRun = (id: string, button: HTMLElement) => {
    const runs = state.runs.includes(id)
      ? state.runs.filter((item) => item !== id)
      : [...state.runs, id]
    state = { ...state, runs }
    saveState()
    button.setAttribute('aria-pressed', String(runs.includes(id)))
  }

  const onClick = (event: Event) => {
    const target = event.target
    if (!(target instanceof Element)) return
    const card = target.closest<HTMLElement>('[data-pick]')
    if (card && grid.contains(card)) return pick(card.dataset.pick ?? '')
    const button = target.closest<HTMLElement>(
      '[data-plan-done], [data-plan-run], [data-plan-undo]',
    )
    if (!button || !mount.contains(button)) return
    if (button.dataset.planDone) return done(button)
    if (button.dataset.planRun) return toggleRun(button.dataset.planRun, button)
    const id = Number(button.dataset.planUndo)
    if (!readOnly && mark(id, false)) render(true)
  }
  root.addEventListener('click', onClick)

  // ---------- lo que cambia desde fuera ----------
  /** Si el personaje cambió, otra lista de elegidos; en todo caso, el progreso de ahora. */
  const reread = () => {
    progress = readProgress(storage)
    readOnly = activeReadOnly(storage)
    const next = activeCharacter(readCharacters(storage))?.id ?? null
    if (next !== characterId) {
      characterId = next
      loadState()
    }
    if (!holding) render()
  }
  const offWrite = onProgressWrite(reread)
  const onStorage = (event: StorageEvent) => {
    const key = event.key
    if (
      key === null ||
      key === PROGRESS_KEY ||
      key === CHARACTER_KEY ||
      key.startsWith('ta-web:planner')
    ) {
      if (key?.startsWith('ta-web:planner') && key === plannerKey(characterId)) loadState()
      reread()
    }
  }
  window.addEventListener('storage', onStorage)
  // La petición de cambiar de personaje la atiende el menú de la cuenta; cuando termina, el
  // progreso y los personajes ya cambiaron y llegan por las vías de arriba. Esto solo recalcula
  // por si no hubo cambio visible.
  const onPick = () => window.setTimeout(reread, 0)
  window.addEventListener(PICK_CHARACTER_EVENT, onPick)

  loadState()
  if (arrival) {
    try {
      window.history.replaceState(window.history.state, '', window.location.pathname)
    } catch {
      // Sin historial, el parámetro se queda en la dirección y ya.
    }
  }
  draw()

  return () => {
    started = false
    offWrite()
    root.removeEventListener('click', onClick)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(PICK_CHARACTER_EVENT, onPick)
    clearTimeout(timer)
    toast.remove()
  }
}
