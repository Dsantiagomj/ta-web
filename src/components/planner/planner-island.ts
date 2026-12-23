// La isla del Planificador de Dofus (PREM-10, DESIGN.md, Dofus planner). Fuera de React, como
// las demás del progreso: las tarjetas las pinta el servidor (PlannerCards) y esto les da el
// estado (elegida o no, «Te faltan N de M») y dibuja la ruta con `planRoute`.
//
// - Lo elegido y las mazmorras hechas se guardan por personaje (`ta-web:planner:<id>`) y en su
//   cuenta (lib/planner/client/sync.ts).
// - Marcar una misión escribe lo mismo que en toda la web (`markQuest`, `ta-web:progress`), con
//   el aviso «hecha» y «Deshacer» de las guías.
// - «Antes de empezar»: si los Dofus elegidos piden mazmorras que ninguna misión suya pide, la
//   ruta abre con esa parada (`beforeDungeons`); lo hecho va en `state.dungeons`, aparte del
//   progreso de las misiones.
// - Dos vistas bajo las tarjetas: «Tu ruta» y «Lista de compras» (PREM-11), que suma lo que
//   piden las guías de las misiones que quedan en la ruta. Lo que el personaje ya tiene se guarda
//   en la misma clave (`owned`); `?vista=compras` abre la lista y se mantiene al cambiar.
// - El personaje puede llegar después del primer clic: lo apunta la cabecera cuando el servidor
//   dice quién mira. Lo cambiado hasta entonces en esta visita se le pasa la primera vez que
//   llega, si es de quien abrió la página; cambiar de personaje después no arrastra nada.
// - Se vuelve a calcular al elegir, con cada guardado del progreso y al cambiar de personaje.
// - Las filas no llevan `data-q`: ese atributo lo busca la isla de «Misiones hechas» y les
//   pondría sus propios botones.

import { startCharacterUi } from '@/components/checklist/character-ui'
import { progressStrings } from '@/components/checklist/progress-strings'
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
  openProgress,
  PROGRESS_KEY,
  type Progress,
} from '@/lib/checklists/progress/store'
import { beforeDungeons, splitBefore } from '@/lib/planner/client/before'
import {
  applyChanges,
  dofusLeft,
  doneInPicked,
  emptyState,
  joinList,
  leftLabel,
  mergePicks,
  noChanges,
  noteArrival,
  noteChanges,
  parseState,
  plannerKey,
  plural,
  questCount,
  runId,
  shortDungeon,
  summaryParts,
  type PlannerState,
  type VisitChanges,
} from '@/lib/planner/client/logic'
import { withChanges } from '@/lib/planner/client/saved'
import {
  copyText,
  isGot,
  missingRows,
  questsAsking,
  shoppingList,
  type ShopRow,
} from '@/lib/planner/client/shopping'
import { plannerStrings as s } from '@/lib/planner/client/strings'
import { createPlannerSync, readSaved, writeSaved } from '@/lib/planner/client/sync'
import { planRoute } from '@/lib/planner/route'
import type {
  BeforeDungeon,
  PlannerData,
  PlannerQuest,
  Route,
  RouteQuest,
  RouteStop,
} from '@/lib/planner/types'

import { smoothUpdate } from '@/components/ui/view-transition'
import type { ImageAsset } from '@/components/ui/types'
import { questDoneStrings as qd } from '@/components/game/quest-done-strings'

const TOAST_MS = 5000
const LEAVE_MS = 420
/** Lo que «Copiar lo que falta» espera al personaje: menos que los 5 s que dura el permiso del clic. */
const COPY_WAIT_MS = 4000
const VIEW_TYPE = 'planificador'

const CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
const COPY =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>'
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

/**
 * Arranca el planificador sobre `root` con los datos del servidor; devuelve cómo pararlo.
 * `ownCharacters` son los personajes de quien abrió la página (sus ids).
 */
export function startPlanner(
  root: HTMLElement,
  data: PlannerData,
  ownCharacters: readonly string[],
): () => void {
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

  const stored = openProgress(storage)
  let progress: Progress = stored.initial
  let readOnly = activeReadOnly(storage)
  let characterId = activeCharacter(readCharacters(storage))?.id ?? null
  let state: PlannerState = emptyState()
  // Hasta que se conoce al personaje, lo tocado va a la clave suelta y se apunta aquí para él.
  let waiting = characterId === null
  const changes = noChanges()
  // El Dofus de `?dofus=`: se añade al llegar y de nuevo si el personaje aparece después. Puesto en
  // un personaje, ya se usó: si luego se quita, aquí o en otro navegador, no vuelve.
  let arrival: string | null = new URLSearchParams(window.location.search).get('dofus')
  type View = 'ruta' | 'compras'
  let view: View =
    new URLSearchParams(window.location.search).get('vista') === 'compras' ? 'compras' : 'ruta'
  let group: 'parada' | 'todo' = 'parada'

  const isDone = (id: number) => isQuestDone(progress, id)

  /** Las mazmorras de «Antes de empezar»: las que faltan y las ya hechas. */
  const beforeSplit = () => splitBefore(beforeDungeons(data, state.picks), state.dungeons)

  /** Guarda lo tocado sin personaje conocido, en la clave suelta: no es de ninguna cuenta. */
  const saveLoose = () => {
    try {
      storage.setItem(plannerKey(null), JSON.stringify(state))
    } catch {
      // Sin dónde guardar, lo elegido vale mientras la página siga abierta.
    }
  }

  /** Lo del personaje también está en su cuenta: se trae al llegar y se envía al cambiar. */
  const sync = createPlannerSync({
    storage,
    fetch: (input, init) => window.fetch(input, init),
    onChange: () => {
      loadState()
      if (!holding) render()
    },
  })
  /** Solo los de quien abrió la página: de otro, su cuenta no dejaría. */
  const followCharacter = () =>
    sync.follow(characterId !== null && ownCharacters.includes(characterId) ? characterId : null)

  /**
   * Guarda unos cambios en lo del personaje, cada uno con su hora. Se ponen encima de lo que hay
   * guardado y no de lo que esta pestaña tenía: otra pudo cambiar algo más.
   */
  const saveChanges = (id: string, changed: VisitChanges) => {
    const saved = withChanges(readSaved(storage, id), changed, Date.now())
    // Sin dónde guardar, lo elegido vale mientras la página siga abierta.
    state = writeSaved(storage, id, saved) ? saved.state : applyChanges(state, changed)
    sync.touched()
  }

  const readRaw = (key: string): string | null => {
    try {
      return storage.getItem(key)
    } catch {
      // Sin almacenamiento, la ruta empieza sin nada elegido.
      return null
    }
  }
  /** La clave suelta al llegar: lo de otras visitas, que no se sabe de quién es. */
  const looseBefore = waiting ? readRaw(plannerKey(null)) : null

  const loadState = () => {
    if (characterId !== null) state = readSaved(storage, characterId).state
    else {
      const saved = parseState(readRaw(plannerKey(null)))
      state = waiting ? applyChanges(saved, changes) : saved
    }
    const picks = mergePicks(state.picks, arrival, known)
    if (characterId !== null) arrival = null
    if (picks === state.picks) return
    if (characterId !== null) return update({ ...state, picks })
    // Con el que se llegó no es un cambio del miembro: no se apunta para el personaje.
    state = { ...state, picks }
    saveLoose()
  }

  /** Cambia lo que se guarda; mientras no se conoce al personaje, también lo apunta para él. */
  const update = (next: PlannerState) => {
    if (characterId !== null) {
      const changed = noChanges()
      noteChanges(changed, state, next)
      return saveChanges(characterId, changed)
    }
    if (waiting) noteChanges(changes, state, next)
    state = next
    saveLoose()
  }

  /** El Dofus de `?dofus=` también es de esta visita, si es de una guía publicada. */
  const keepArrival = () => {
    if (waiting && arrival && known.includes(arrival)) noteArrival(changes, arrival)
  }

  /** La primera llegada del personaje: lo de esta visita pasa a él y sale de la clave suelta. */
  const giveToCharacter = (id: string) => {
    keepArrival()
    waiting = false
    saveChanges(id, changes)
    try {
      if (looseBefore === null) storage.removeItem(plannerKey(null))
      else storage.setItem(plannerKey(null), looseBefore)
    } catch {
      // Se queda en la clave suelta, que con personaje ya no se lee.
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

  /** Quita el aviso y su «Deshacer». */
  const hush = () => {
    clearTimeout(timer)
    toast.removeAttribute('data-visible')
    toast.replaceChildren()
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
      const characters = readCharacters(storage)
      const name = activeCharacter(characters)?.name
      // Con dos o más, el selector de las checklists dice de quién es y deja cambiarlo.
      who.hidden = !name || (characters?.list.length ?? 0) > 1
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

  // ---------- «Antes de empezar» ----------
  const dungeonName = (id: number) => data.dungeons[String(id)]?.name ?? ''

  /** Cómo se llama la entrada en el aviso y en las etiquetas: la mazmorra o «según tu nivel». */
  const beforeName = (entry: BeforeDungeon) =>
    entry.options.length > 1
      ? s.before.levelName
      : shortDungeon(dungeonName(entry.options[0]!.dungeon))

  const beforeRow = (entry: BeforeDungeon): HTMLElement => {
    const asked = entry.dofus.flatMap((slug) => dofusBySlug.get(slug) ?? [])
    const eggs = h(
      'p',
      { class: 'plan-row__m' },
      h(
        'span',
        {
          class: 'plan-for',
          role: 'group',
          'aria-label': s.route.forDofus(joinList(asked.map((d) => d.name))),
        },
        ...asked.map((dofus) =>
          dofus.egg ? picture(dofus.egg, dofus.name) : h('span', { class: 'plan-tag' }, dofus.name),
        ),
      ),
    )
    const check = h(
      'button',
      {
        type: 'button',
        class: 'lq-done',
        'aria-pressed': 'false',
        'aria-label': s.before.doneLabel(beforeName(entry)),
        'data-plan-pre': entry.key,
        disabled: readOnly,
      },
      h('span', { class: 'qd__ck', 'aria-hidden': 'true' }, svg(CHECK)),
    )
    if (entry.options.length > 1) {
      return h(
        'li',
        { class: 'plan-run plan-pre plan-pre--lvl', 'data-pre': entry.key },
        h(
          'div',
          { class: 'plan-run__txt' },
          h('p', { class: 'plan-run__t' }, s.before.byLevel),
          h(
            'ul',
            { class: 'plan-opts', role: 'list' },
            ...entry.options.map((option) => {
              const dungeon = data.dungeons[String(option.dungeon)]
              return h(
                'li',
                {},
                h(
                  'span',
                  { class: 'plan-opts__boss', 'aria-hidden': 'true' },
                  dungeon?.boss ? picture(dungeon.boss, '') : null,
                ),
                h(
                  'span',
                  { class: 'plan-opts__t' },
                  option.range ? h('b', {}, option.range) : null,
                  option.range ? ' · ' : null,
                  dungeon?.name ?? '',
                ),
              )
            }),
          ),
          eggs,
        ),
        check,
      )
    }
    const dungeon = data.dungeons[String(entry.options[0]!.dungeon)]
    return h(
      'li',
      { class: 'plan-run plan-pre', 'data-pre': entry.key },
      h(
        'span',
        { class: 'plan-run__boss', 'aria-hidden': 'true' },
        dungeon?.boss ? picture(dungeon.boss, '') : null,
      ),
      h(
        'div',
        { class: 'plan-run__txt' },
        h('p', { class: 'plan-run__t' }, dungeon?.name ?? ''),
        entry.level !== null && h('p', { class: 'plan-run__k' }, s.route.level(entry.level)),
        eggs,
      ),
      check,
    )
  }

  const beforeStop = (entries: BeforeDungeon[]): HTMLElement =>
    h(
      'li',
      { class: 'plan-stop plan-stop--pre' },
      h(
        'div',
        { class: 'plan-stop__h' },
        h('span', { class: 'plan-stop__n' }, `${s.route.stop(1)} · ${s.before.tag}`),
        h('h3', { class: 'plan-stop__t' }, s.before.title),
        h('span', { class: 'plan-stop__c' }, plural(entries.length, s.route.dungeon)),
      ),
      h('p', { class: 'plan-pre__lead' }, s.before.lead),
      h('ul', { class: 'plan-runs', role: 'list' }, ...entries.map(beforeRow)),
    )

  const beforeDoneList = (entries: BeforeDungeon[]): HTMLElement | null => {
    if (entries.length === 0) return null
    return h(
      'details',
      { class: 'plan-did' },
      h('summary', {}, s.before.did(entries.length)),
      h(
        'ul',
        { role: 'list' },
        ...entries.map((entry) =>
          h(
            'li',
            {},
            h(
              'span',
              {},
              entry.options.length > 1
                ? `${s.before.byLevel} (${entry.options.map((o) => shortDungeon(dungeonName(o.dungeon))).join(', ')})`
                : dungeonName(entry.options[0]!.dungeon),
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'plan-undo',
                'data-plan-pre-undo': entry.key,
                'aria-label': s.before.undoLabel(beforeName(entry)),
                disabled: readOnly,
              },
              s.before.undo,
            ),
          ),
        ),
      ),
    )
  }

  const routeNodes = (route: Route | null): Node[] => {
    const out: Node[] = []
    if (!route) {
      out.push(h('p', { class: 'plan-empty' }, s.route.nonePicked))
      return out
    }
    const before = beforeSplit()
    const lead = before.pending.length > 0 ? 1 : 0
    if (route.total === 0 && lead === 0) {
      out.push(h('p', { class: 'plan-empty' }, s.route.nothingLeft))
    } else {
      const parts = summaryParts({
        total: route.total,
        stops: route.stops.length + lead,
        saved: route.saved,
        dungeons: before.pending.length,
      })
      out.push(
        h(
          'p',
          { class: 'plan-sum' },
          // Sin misiones pendientes, solo las mazmorras: «2 mazmorras en 1 parada».
          route.total > 0 ? h('b', {}, parts.quests) : null,
          parts.dungeons && route.total > 0 ? s.route.sumAnd : null,
          parts.dungeons && h('b', {}, parts.dungeons),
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
          lead > 0 && beforeStop(before.pending),
          ...route.stops.map((stop, index) =>
            stop.kind === 'dungeons'
              ? dungeonStop(stop, index + lead, counter)
              : zoneStop(stop, index + lead, counter),
          ),
        ),
      )
    }
    const done = doneList()
    if (done) out.push(done)
    const doneBefore = beforeDoneList(route ? beforeSplit().done : [])
    if (doneBefore) out.push(doneBefore)
    return out
  }

  // ---------- la lista de compras ----------
  const stopName = (stop: RouteStop) =>
    stop.kind === 'dungeons' ? s.route.together : (stop.zone ?? s.route.noPlace)

  /** «Para A (3), B (2) y C»: cada misión con su enlace y, si son varias, lo que pide. */
  const usesLine = (row: ShopRow): Child[] => {
    const many = row.uses.length > 1
    const out: Child[] = [s.shop.forQuests]
    row.uses.forEach((use, index) => {
      const quest = data.quests[String(use.quest)]
      if (!quest) return
      if (index > 0) out.push(index === row.uses.length - 1 ? ' y ' : ', ')
      out.push(quest.slug ? h('a', { href: `/${quest.slug}` }, quest.title) : quest.title)
      if (many && use.quantity !== null) {
        out.push(' ', h('span', { class: 'shop-row__q' }, `(${use.quantity})`))
      }
    })
    return out
  }

  const stepper = (row: ShopRow): HTMLElement => {
    const id = String(row.item.id)
    const got = isGot(row)
    return h(
      'div',
      { class: 'shop-qty', role: 'group', 'aria-label': s.shop.howMany },
      h(
        'button',
        {
          type: 'button',
          class: 'shop-qty__b',
          'data-shop-step': '-1',
          'data-item': id,
          'data-f': `s:${id}:-1`,
          'aria-label': s.shop.less,
          disabled: readOnly || row.have === 0,
        },
        '−',
      ),
      h('input', {
        class: 'shop-qty__in',
        inputmode: 'numeric',
        autocomplete: 'off',
        'data-shop-own': id,
        'data-f': `o:${id}`,
        value: String(row.have),
        'aria-label': s.shop.howManyOf(row.item.name),
        disabled: readOnly,
      }),
      h('span', { class: 'shop-qty__of' }, s.shop.of(row.need)),
      h(
        'button',
        {
          type: 'button',
          class: 'shop-qty__b',
          'data-shop-step': '1',
          'data-item': id,
          'data-f': `s:${id}:1`,
          'aria-label': s.shop.more,
          disabled: readOnly || got,
        },
        '+',
      ),
    )
  }

  const shopRow = (row: ShopRow): HTMLElement => {
    const id = String(row.item.id)
    const partial = row.have > 0 && !isGot(row)
    return h(
      'li',
      { class: partial ? 'shop-row shop-row--part' : 'shop-row', 'data-shop-row': id },
      h(
        'span',
        { class: 'shop-row__img', 'aria-hidden': 'true' },
        row.item.icon ? picture(row.item.icon, '') : null,
      ),
      h(
        'div',
        { class: 'shop-row__txt' },
        h(
          'p',
          { class: 'shop-row__t' },
          ...(row.total !== null
            ? [h('b', { class: 'shop-row__n' }, `${row.total}${s.shop.times}`), ' ']
            : []),
          row.item.name,
        ),
        row.details.length > 0 && h('p', { class: 'shop-row__d' }, row.details.join(' · ')),
        h('p', { class: 'shop-row__k' }, ...usesLine(row)),
        partial &&
          h(
            'div',
            { class: 'shop-bar', 'aria-hidden': 'true' },
            h('span', { style: `--p:${Math.round((row.have / row.need) * 100)}%` }),
          ),
      ),
      row.need > 1 ? stepper(row) : null,
      h(
        'button',
        {
          type: 'button',
          class: 'lq-done shop-ck',
          'aria-pressed': 'false',
          'aria-label': s.shop.gotIt(row.item.name, row.total),
          'data-shop-got': id,
          'data-f': `k:${id}`,
          disabled: readOnly,
        },
        h('span', { class: 'qd__ck', 'aria-hidden': 'true' }, svg(CHECK)),
      ),
    )
  }

  const shopNodes = (route: Route | null, rows: ShopRow[]): Node[] => {
    if (!route) return [h('p', { class: 'plan-empty' }, s.shop.nonePicked)]
    if (rows.length === 0) return [h('p', { class: 'plan-empty' }, s.shop.noNeeds)]
    const left = missingRows(rows)
    const got = rows.filter(isGot)
    const asking = questsAsking(rows)
    const radio = (value: typeof group, label: string) =>
      h(
        'button',
        {
          type: 'button',
          role: 'radio',
          'aria-checked': String(group === value),
          'data-shop-group': value,
          'data-f': `g:${value}`,
        },
        label,
      )
    // La parada «Antes de empezar» de la ruta cuenta: la lista usa los mismos números.
    const lead = beforeSplit().pending.length > 0 ? 1 : 0
    const out: Node[] = [
      h(
        'div',
        { class: 'shop-top' },
        h(
          'p',
          { class: 'plan-sum' },
          ...(left.length
            ? [
                s.shop.sumLead,
                h('b', {}, plural(left.length, s.shop.object)),
                s.shop.sumFor,
                h('b', {}, s.shop.questsFor(asking)),
                s.shop.sumEnd(asking),
              ]
            : [s.shop.allHave]),
        ),
        h(
          'div',
          { class: 'shop-tools' },
          h(
            'div',
            { class: 'shop-seg', role: 'radiogroup', 'aria-label': s.shop.order },
            radio('parada', s.shop.byStop),
            radio('todo', s.shop.together),
          ),
          left.length > 0 &&
            h(
              'button',
              { type: 'button', class: 'sv-btn shop-copy', 'data-shop-copy': '', 'data-f': 'c' },
              svg(COPY),
              s.shop.copy,
            ),
        ),
      ),
    ]
    if (left.length > 0) {
      if (group === 'todo') {
        const sorted = [...left].sort((a, b) => a.item.name.localeCompare(b.item.name, 'es'))
        out.push(h('ul', { class: 'shop-list', role: 'list' }, ...sorted.map(shopRow)))
      } else {
        const stops = route.stops.flatMap((stop, index) => {
          const here = left.filter((row) => row.stop === index)
          if (here.length === 0) return []
          return h(
            'li',
            { class: 'plan-stop shop-stop' },
            h(
              'div',
              { class: 'plan-stop__h' },
              h('span', { class: 'plan-stop__n' }, s.shop.before(index + 1 + lead)),
              h('h3', { class: 'plan-stop__t' }, stopName(stop)),
            ),
            h('ul', { class: 'shop-list', role: 'list' }, ...here.map(shopRow)),
          )
        })
        out.push(h('ol', { class: 'plan-stops', role: 'list' }, ...stops))
      }
    }
    if (got.length > 0) {
      out.push(
        h(
          'details',
          { class: 'plan-did', open: left.length === 0 },
          h('summary', {}, s.shop.gotList(got.length)),
          h(
            'ul',
            { role: 'list' },
            ...got.map((row) =>
              h(
                'li',
                {},
                h(
                  'span',
                  {},
                  row.total !== null ? `${row.total}${s.shop.times} ` : '',
                  row.item.name,
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'plan-undo',
                    'data-shop-ungot': String(row.item.id),
                    'aria-label': s.shop.ungotLabel(row.item.name),
                    disabled: readOnly,
                  },
                  s.shop.ungot,
                ),
              ),
            ),
          ),
        ),
      )
    }
    out.push(h('p', { class: 'shop-foot' }, s.shop.foot))
    return out
  }

  // ---------- las pestañas ----------
  const badge = h('span', { class: 'plan-tabs__n' })
  const tab = (value: View, label: string, extra?: Node) =>
    h(
      'button',
      {
        type: 'button',
        role: 'tab',
        id: `plan-tab-${value}`,
        'aria-controls': 'plan-panel',
        'aria-selected': String(view === value),
        'data-plan-view': value,
      },
      label,
      extra,
    )
  const tabRoute = tab('ruta', s.tabs.route)
  const tabShop = tab('compras', s.tabs.shop, badge)
  const tablist = h(
    'div',
    { class: 'plan-tabs', role: 'tablist', 'aria-label': s.tabs.label },
    tabRoute,
    tabShop,
  )
  mount.before(tablist)
  mount.setAttribute('role', 'tabpanel')
  mount.id = 'plan-panel'

  const paintTabs = (missing: number) => {
    tabRoute.setAttribute('aria-selected', String(view === 'ruta'))
    tabShop.setAttribute('aria-selected', String(view === 'compras'))
    mount.setAttribute('aria-labelledby', `plan-tab-${view}`)
    badge.textContent = String(missing)
    if (missing === 0) badge.remove()
    else if (!badge.isConnected) tabShop.append(badge)
  }

  /** La ruta que piden los Dofus elegidos; null si no hay ninguno. */
  const currentRoute = () => (state.picks.length ? planRoute(data, state.picks, isDone) : null)
  const currentRows = (route: Route | null) => (route ? shoppingList(data, route, state.owned) : [])

  /** El control que tiene el foco dentro del panel, para devolvérselo tras volver a dibujar. */
  const focusKey = () => {
    const active = document.activeElement
    return active instanceof HTMLElement && mount.contains(active)
      ? (active.dataset.f ?? null)
      : null
  }
  const restoreFocus = (key: string | null) => {
    if (!key) return
    const control =
      mount.querySelector<HTMLElement>(`[data-f="${key}"]:not(:disabled)`) ??
      mount.querySelector<HTMLElement>(`[data-f="o:${key.split(':')[1]}"]:not(:disabled)`)
    control?.focus()
  }

  const draw = () => {
    paintCards()
    const focus = focusKey()
    const route = currentRoute()
    const rows = currentRows(route)
    paintTabs(missingRows(rows).length)
    mount.replaceChildren(...(view === 'compras' ? shopNodes(route, rows) : routeNodes(route)))
    restoreFocus(focus)
  }

  /** Dibuja ya, o dentro de una transición de vista cuando lo pidió el lector. */
  const render = (smooth = false) => {
    if (smooth) smoothUpdate(draw, VIEW_TYPE)
    else draw()
  }

  // ---------- acciones ----------
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let holding = false

  /** Guarda el progreso con la misión marcada o no; «same» si ya estaba así, false si no se pudo. */
  const mark = (id: number, on: boolean) => {
    // Otra pestaña pudo guardar sin que esta lo sepa: se parte de lo guardado, no de lo pintado.
    progress = stored.changed() ?? progress
    const next = markQuest(progress, id, on, Date.now())
    if (next === progress) return 'same'
    if (!stored.write(next)) {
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
    const marked = mark(id, true)
    if (!marked) {
      holding = false
      return
    }
    button.setAttribute('aria-pressed', 'true')
    row?.setAttribute('data-leaving', '')
    // Si ya la había marcado otra pestaña, no hay nada de este botón que deshacer.
    const undo = () => {
      mark(id, false)
      render(true)
    }
    say(qd.toastDone(quest.title), marked === 'same' ? undefined : undo)
    window.setTimeout(
      () => {
        holding = false
        render()
      },
      holding ? LEAVE_MS : 0,
    )
  }

  /** Marca una mazmorra de «Antes de empezar» como hecha o no; false si no hay nada que cambiar. */
  const setBefore = (key: string, on: boolean): boolean => {
    if (state.dungeons.includes(key) === on) return false
    const dungeons = on ? [...state.dungeons, key] : state.dungeons.filter((item) => item !== key)
    update({ ...state, dungeons })
    return true
  }

  const doneBefore = (button: HTMLElement) => {
    const key = button.dataset.planPre ?? ''
    const entry = beforeDungeons(data, state.picks).find((item) => item.key === key)
    if (!entry || readOnly || !setBefore(key, true)) return
    const row = button.closest<HTMLElement>('.plan-pre')
    const stopEl = button.closest<HTMLElement>('.plan-stop')
    // La última de la parada se lleva la parada entera con su animación.
    const last = stopEl?.querySelectorAll('.plan-pre:not([data-leaving])').length === 1
    holding = !reducedMotion()
    button.setAttribute('aria-pressed', 'true')
    row?.setAttribute('data-leaving', '')
    if (last) stopEl?.setAttribute('data-leaving', '')
    say(entry.options.length > 1 ? s.before.toastLevel : s.before.toast(beforeName(entry)), () => {
      setBefore(key, false)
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
    keepArrival()
    arrival = null
    update({ ...state, picks })
    render(true)
  }

  const toggleRun = (id: string, button: HTMLElement) => {
    const runs = state.runs.includes(id)
      ? state.runs.filter((item) => item !== id)
      : [...state.runs, id]
    update({ ...state, runs })
    button.setAttribute('aria-pressed', String(runs.includes(id)))
  }

  /** Cambia la dirección sin añadir historial; sin historial, la dirección se queda como está. */
  const replaceQuery = (change: (params: URLSearchParams) => void) => {
    try {
      const url = new URL(window.location.href)
      change(url.searchParams)
      const query = url.searchParams.toString()
      window.history.replaceState(
        window.history.state,
        '',
        `${url.pathname}${query ? `?${query}` : ''}${url.hash}`,
      )
    } catch {
      // Sin historial, la pestaña cambia igual; solo la dirección no lo recuerda.
    }
  }

  const setView = (next: View) => {
    if (next === view) return
    view = next
    replaceQuery((params) =>
      next === 'compras' ? params.set('vista', next) : params.delete('vista'),
    )
    draw()
    // Vuelve a lanzar la entrada del panel (se desvanece y sube un poco).
    mount.removeAttribute('data-enter')
    void mount.offsetWidth
    mount.setAttribute('data-enter', '')
  }

  /** Guarda cuántos tiene de un objeto, sin pasar de lo que pide; false si no cambió nada. */
  const setOwned = (id: number, count: number): boolean => {
    if (readOnly) return false
    const row = currentRows(currentRoute()).find((entry) => entry.item.id === id)
    if (!row) return false
    const next = Math.max(0, Math.min(row.need, Math.round(Number.isNaN(count) ? 0 : count)))
    if (next === row.have) return false
    const owned = { ...state.owned }
    if (next > 0) owned[String(id)] = next
    else delete owned[String(id)]
    update({ ...state, owned })
    if (next < row.need) {
      draw()
      return true
    }
    // Llegó al total: la fila se va con su animación y recién entonces pasa a «Ya lo tienes».
    holding = !reducedMotion()
    mount.querySelector(`[data-shop-row="${id}"]`)?.setAttribute('data-leaving', '')
    say(s.shop.have(row.item.name), () => {
      const back = { ...state.owned }
      if (row.have > 0) back[String(id)] = row.have
      else delete back[String(id)]
      update({ ...state, owned: back })
      draw()
    })
    window.setTimeout(
      () => {
        holding = false
        draw()
      },
      holding ? LEAVE_MS : 0,
    )
    return true
  }

  const listText = () =>
    copyText(currentRows(currentRoute()), activeCharacter(readCharacters(storage))?.name ?? null)

  /** El personaje de quien abrió la página está por llegar: la lista de ahora aún no es la suya. */
  const characterDue = () => waiting && ownCharacters.length > 0
  /** Sigue con la copia que espera al personaje; `reread` lo llama cuando llega. */
  let onCharacter: (() => void) | null = null
  let copyTimer: ReturnType<typeof setTimeout> | undefined

  /** El texto con el nombre del personaje y lo que ya tiene; si no llega, el de la pantalla. */
  const listTextOfCharacter = async (): Promise<string> => {
    await new Promise<void>((resolve) => {
      onCharacter = resolve
      copyTimer = setTimeout(resolve, COPY_WAIT_MS)
    })
    clearTimeout(copyTimer)
    onCharacter = null
    return listText()
  }

  /**
   * Safari solo deja escribir en el portapapeles dentro del clic. Si hay que esperar, se le da ya
   * la promesa del texto; un navegador sin `ClipboardItem` escribe cuando el texto está.
   */
  const writeList = (): Promise<void> => {
    const { clipboard } = navigator
    if (!characterDue()) return clipboard.writeText(listText())
    const text = listTextOfCharacter()
    if (typeof ClipboardItem === 'undefined' || typeof clipboard.write !== 'function') {
      return text.then((value) => clipboard.writeText(value))
    }
    const blob = text.then((value) => new Blob([value], { type: 'text/plain' }))
    return clipboard.write([new ClipboardItem({ 'text/plain': blob })])
  }

  const copyList = () => {
    // Una copia ya espera al personaje: otro clic no pide otra.
    if (onCharacter) return
    try {
      void writeList().then(
        () => say(s.shop.copied),
        () => {},
      )
    } catch {
      // Sin portapapeles (o sin permiso), la lista se puede seguir leyendo en pantalla.
    }
  }

  const onShopClick = (button: HTMLElement) => {
    // Safari no da el foco al pulsar un botón: se lo damos para que sobreviva al redibujado.
    button.focus()
    const { shopGroup, shopStep, shopGot, shopUngot } = button.dataset
    if (shopGroup) {
      group = shopGroup === 'todo' ? 'todo' : 'parada'
      return draw()
    }
    if (button.hasAttribute('data-shop-copy')) return copyList()
    if (readOnly) return
    if (shopStep) {
      const id = Number(button.dataset.item)
      const row = currentRows(currentRoute()).find((entry) => entry.item.id === id)
      if (row) setOwned(id, row.have + Number(shopStep))
      return
    }
    if (shopGot) return void setOwned(Number(shopGot), Infinity)
    if (shopUngot) {
      const owned = { ...state.owned }
      delete owned[shopUngot]
      update({ ...state, owned })
      draw()
    }
  }

  const onClick = (event: Event) => {
    const target = event.target
    if (!(target instanceof Element)) return
    const tabButton = target.closest<HTMLElement>('[data-plan-view]')
    if (tabButton && tablist.contains(tabButton)) {
      tabButton.focus()
      return setView(tabButton.dataset.planView === 'compras' ? 'compras' : 'ruta')
    }
    const card = target.closest<HTMLElement>('[data-pick]')
    if (card && grid.contains(card)) return pick(card.dataset.pick ?? '')
    const button = target.closest<HTMLElement>(
      '[data-plan-done], [data-plan-run], [data-plan-undo], [data-plan-pre], [data-plan-pre-undo], [data-shop-group], [data-shop-step], [data-shop-got], [data-shop-ungot], [data-shop-copy]',
    )
    if (!button || !mount.contains(button)) return
    if (button.dataset.planDone) return done(button)
    if (button.dataset.planRun) return toggleRun(button.dataset.planRun, button)
    if (button.dataset.planPre) return doneBefore(button)
    if (button.dataset.planPreUndo) {
      if (!readOnly && setBefore(button.dataset.planPreUndo, false)) render(true)
      return
    }
    if (!button.dataset.planUndo) return onShopClick(button)
    const id = Number(button.dataset.planUndo)
    if (!readOnly && mark(id, false)) render(true)
  }
  root.addEventListener('click', onClick)

  /** Lo que se escribe en «cuántas tienes»: al salir del campo o con Enter. */
  const commitTyped = (input: HTMLInputElement) => {
    const id = Number(input.dataset.shopOwn)
    if (!setOwned(id, Number(input.value.trim()))) {
      // Sin cambio (o fuera de lugar), el campo vuelve a lo que de verdad tiene.
      const row = currentRows(currentRoute()).find((entry) => entry.item.id === id)
      if (row) input.value = String(row.have)
    }
  }
  const onChange = (event: Event) => {
    const input = event.target
    if (input instanceof HTMLInputElement && input.dataset.shopOwn && mount.contains(input)) {
      commitTyped(input)
    }
  }
  const onKey = (event: KeyboardEvent) => {
    const input = event.target
    if (
      event.key === 'Enter' &&
      input instanceof HTMLInputElement &&
      input.dataset.shopOwn &&
      mount.contains(input)
    ) {
      event.preventDefault()
      commitTyped(input)
    }
  }
  root.addEventListener('change', onChange)
  root.addEventListener('keydown', onKey)

  // ---------- lo que cambia desde fuera ----------
  // «Progreso de [personaje]» con el selector de las checklists, junto a «Tus Dofus» (UX-16).
  // Cambiar lo atiende el menú de la cuenta, como allí.
  const switcher = who?.parentElement
    ? startCharacterUi({
        host: who.parentElement,
        onUnhandled: () => say(progressStrings.character.signIn),
      })
    : null

  /** Si el personaje cambió, otra lista de elegidos; en todo caso, el progreso de ahora. */
  const reread = () => {
    switcher?.refresh()
    progress = stored.changed() ?? progress
    readOnly = activeReadOnly(storage)
    const next = activeCharacter(readCharacters(storage))?.id ?? null
    if (next !== characterId) {
      const first = waiting && next !== null
      // `?dofus=` es para el primer personaje: no pasa al siguiente ni a uno de otra cuenta.
      const own = first && ownCharacters.includes(next)
      if (!own) {
        arrival = null
        waiting = waiting && !first
        // El «Deshacer» que quede a la vista es de lo que marcó el personaje anterior.
        hush()
      }
      characterId = next
      loadState()
      if (own) giveToCharacter(next)
      followCharacter()
    }
    if (!holding) render()
    if (!characterDue()) onCharacter?.()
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
  // Una página que vuelve de la caché de «atrás» no recibió los avisos de las demás.
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) reread()
  }
  window.addEventListener('pageshow', onPageShow)
  // La petición de cambiar de personaje la atiende el menú de la cuenta; cuando termina, el
  // progreso y los personajes ya cambiaron y llegan por las vías de arriba. Esto solo recalcula
  // por si no hubo cambio visible.
  const onPick = () => window.setTimeout(reread, 0)
  window.addEventListener(PICK_CHARACTER_EVENT, onPick)

  const linked = arrival !== null
  loadState()
  followCharacter()
  // `?dofus=` ya se usó: se quita de la dirección y se deja `?vista=`.
  if (linked) replaceQuery((params) => params.delete('dofus'))
  draw()

  return () => {
    started = false
    offWrite()
    sync.stop()
    root.removeEventListener('click', onClick)
    root.removeEventListener('change', onChange)
    root.removeEventListener('keydown', onKey)
    tablist.remove()
    for (const name of ['role', 'id', 'aria-labelledby', 'data-enter']) mount.removeAttribute(name)
    window.removeEventListener('storage', onStorage)
    window.removeEventListener('pageshow', onPageShow)
    window.removeEventListener(PICK_CHARACTER_EVENT, onPick)
    switcher?.destroy()
    clearTimeout(timer)
    clearTimeout(copyTimer)
    toast.remove()
  }
}
