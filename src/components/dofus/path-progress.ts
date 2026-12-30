// Lo que lleva cada personaje en la guía de un Dofus (DESIGN.md, Dofus guide page), solo con Premium: con
// quién juegas, cada misión que marcas, por dónde va cada uno, el camino andado y el huevo, que se
// llena de color. Fuera de React, como las demás islas de Premium: el servidor dejó los huecos
// (`.dwho` y `.dstop__pc`) y las misiones de cada fila en `data-q`.
//
// Lo que hizo cada uno y cómo se guarda está en team-progress.ts; cambiar de personaje, en
// play-now.ts; el camino andado lo dibuja path-island.ts cuando se le avisa.

import '@/components/game/guide-who.css'
import { guideWhoStrings } from '@/components/game/guide-who-strings'
import { playerKey, playerNow, playPicker } from '@/components/game/play-now'
import { openPlaySelect, type PlaySelect } from '@/components/game/play-select'
import '@/components/game/team.css'
import { CHECK, face, make, makeButton } from '@/components/game/team-parts'
import { teamProgress } from '@/components/game/team-progress'
import { teamStrings } from '@/components/game/team-strings'
import { localStore } from '@/lib/browser-storage/storage'
import { activeCharacter, type Character } from '@/lib/checklists/progress/character'
import { readRecent } from '@/lib/checklists/progress/character-list'
import { parseQuestMark, type QuestMark } from '@/lib/checklists/progress/quest-mark'
import { onServer, pickedTeam } from '@/lib/checklists/progress/team-pick'

import './path-progress.css'
import { pathProgressStrings as s } from './path-progress-strings'
import { WALKED_EVENT } from './trail'

/** Las caras del equipo en el botón, y las que caben en una fila. */
const TEAM_FACES = 4
const ROW_FACES = 3

const CHEVRON =
  '<svg class="dwho__c" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>'

/** Una misión de la página, con lo que esta isla le pone. */
interface Row {
  el: HTMLElement
  mark: QuestMark
  name: string
  href: string
  check: HTMLButtonElement
  faces: HTMLElement
}

interface Page {
  root: HTMLElement
  rows: Row[]
  who: HTMLButtonElement
  /** «Empezar» tal como llegó. */
  go: { link: HTMLAnchorElement; text: string; href: string } | null
  /** Las hechas en el último pintado y con quién: a las nuevas les salta la marca. */
  before: { who: string; done: Set<Row> } | null
}

/** Con quién se juega y quién más va por este camino. */
interface Party {
  who: Character[]
  /** El servidor del equipo, si se juega con todos. */
  team: string | null
  /** Los del mismo servidor, si se sabe por dónde van. */
  mates: Character[]
  active: Character
}

const percentOf = (done: number, total: number) => Math.round((done / total) * 100)

/** Pone en la página lo que falta: el botón de con quién juegas y, en cada fila, caras y marca. */
function enhance(root: HTMLElement, toggle: (row: Row) => void): Page | null {
  const slot = root.querySelector<HTMLElement>('.dwho')
  if (!slot) return null
  const rows = [...root.querySelectorAll<HTMLElement>('.dquest[data-q]')].map((el) => {
    const title = el.querySelector<HTMLElement>('.dquest__name')!
    const row: Row = {
      el,
      mark: parseQuestMark(el.dataset.q!),
      name: title.textContent.trim(),
      href: title.querySelector('a')?.getAttribute('href') ?? `#${el.id}`,
      check: makeButton('dquest__ck'),
      faces: make('span', 'dquest__who'),
    }
    // Las caras se montan a propósito.
    row.faces.dataset.layoutLintIgnore = ''
    row.check.innerHTML = CHECK
    row.check.addEventListener('click', () => toggle(row))
    el.append(row.faces, row.check)
    return row
  })
  const who = makeButton('dwho__b')
  slot.append(who)

  const link = root.querySelector<HTMLAnchorElement>('.darr__go')
  const text = link?.querySelector('span')?.textContent
  const go = link && text ? { link, text, href: link.getAttribute('href')! } : null

  // La copia sin color, debajo: el huevo se llena por encima de ella.
  const float = root.querySelector('.dback__float')
  const art = float?.firstElementChild
  if (float && art) {
    const grey = art.cloneNode(true) as HTMLElement
    grey.classList.add('dback__grey')
    float.prepend(grey)
  }
  return { root, rows, who, go, before: null }
}

let started = false

/**
 * Arranca la isla una vez por pestaña; sin localStorage no hay personajes que leer. Devuelve
 * cómo pararla (los tests; la página la deja puesta).
 */
export function startPathProgress(): () => void {
  if (started) return () => {}
  const storage = localStore()
  if (!storage) return () => {}
  started = true

  let page: Page | null = null
  let select: PlaySelect | null = null
  /** Se eligió a otro: el selector se cierra cuando la cuenta contesta. */
  let picking = false

  const data = teamProgress(storage, {
    ids: () => page?.rows.flatMap((row) => row.mark.ids) ?? [],
    paint: () => paint(),
  })
  const { did, flip, change } = data
  const picker = playPicker(storage, data.characters, () => paint())

  const party = (): Party | null => {
    const all = data.characters()
    const active = activeCharacter(all)
    if (!all || !active) return null
    const known = data.state() === 'ready'
    const mates = known ? onServer(all.list, active.server) : [active]
    const team = known ? pickedTeam(storage, all) : null
    return { active, mates, team, who: team ? mates : [active] }
  }
  /** Con todo el equipo elegido no se pinta nada hasta saber qué hizo cada uno. */
  const waiting = () => {
    const all = data.characters()
    return data.state() === 'waiting' && all !== null && pickedTeam(storage, all) !== null
  }

  const doneBy = (c: Character) => page?.rows.filter((row) => did(c, row.mark)).length ?? 0
  const total = (who: Character[]) => who.reduce((sum, c) => sum + doneBy(c), 0)

  // ---------- marcar ----------
  const toggle = (row: Row) => {
    const now = party()
    if (!now || waiting()) return
    const missing = now.who.filter((c) => !did(c, row.mark))
    const targets = (missing.length > 0 ? missing : now.who).map((c) => flip(c, row.mark))
    void change(targets, row.name, (saved) =>
      guideWhoStrings.who(
        saved.map((t) => t.c.name),
        now.mates.length,
      ),
    )
  }

  // ---------- con quién juegas ----------
  const open = (opener: HTMLElement) => {
    if (select) return
    opener.setAttribute('aria-expanded', 'true')
    select = openPlaySelect(opener, {
      recent: () => readRecent(storage),
      view: () => {
        const now = playerNow(storage, data.characters())
        const count = page?.rows.length ?? 0
        if (!now || !count) return null
        // Sin lo que hicieron los demás no se dice cómo van.
        const known = data.state() !== 'waiting' && data.state() !== 'lost'
        return {
          characters: now.characters,
          pick: picker.pending ?? playerKey(now),
          busy: picker.pending !== null,
          done: (c) => known && doneBy(c) === count,
          progress: (who) => {
            if (!known) return ''
            return who.length === 1
              ? s.tile(doneBy(who[0]!), count)
              : s.tileTeam(percentOf(total(who), count * who.length))
          },
        }
      },
      texts: { tileLabel: (who) => who, count: s.serverDone },
      pick: (key) => {
        picking = true
        picker.pick(key)
        settle()
      },
      closed: () => {
        select = null
        opener.setAttribute('aria-expanded', 'false')
      },
    })
  }
  const settle = () => {
    if (!picking || picker.pending) return
    picking = false
    select?.close()
  }

  const paintWho = ({ who }: Page, now: Party, count: number, percent: number) => {
    const alone = data.others().length === 0
    const name = now.team ? s.everyone : now.active.name
    const state = now.team ? s.team(percent, now.mates.length) : s.quests(doneBy(now.active), count)
    const faces = make('span', 'dwho__f')
    faces.dataset.layoutLintIgnore = ''
    faces.append(...now.who.slice(0, TEAM_FACES).map(face))
    const text = make('span', 'dwho__t')
    const label = make('b', '', name)
    // Un nombre largo se corta con puntos suspensivos; el title lo lleva entero (UX-05).
    label.title = name
    text.append(label, make('small', '', state))
    who.replaceChildren(faces, text)
    who.disabled = alone
    who.setAttribute('aria-label', (alone ? s.label : s.openLabel)(name, state))
    if (alone) return
    who.setAttribute('aria-haspopup', 'dialog')
    who.setAttribute('aria-expanded', String(select !== null))
    who.insertAdjacentHTML('beforeend', CHEVRON)
  }

  // ---------- el camino ----------
  /** Quién va por cada misión: la primera que le falta. El activo, delante. */
  const whereabouts = ({ rows }: Page, now: Party) => {
    const at = new Map<Row, Character[]>()
    const order = [now.active, ...now.mates.filter((c) => c.id !== now.active.id)]
    for (const c of order) {
      const next = rows.find((row) => !did(c, row.mark))
      if (next) at.set(next, [...(at.get(next) ?? []), c])
    }
    return at
  }

  const paintFaces = (row: Row, here: Character[], now: Party) => {
    const names = here.map((c) => c.name)
    row.faces.replaceChildren(
      ...here.slice(0, ROW_FACES).map((c) => {
        const head = face(c)
        head.toggleAttribute('data-you', !now.team && c.id === now.active.id)
        return head
      }),
    )
    if (here.length === 0) return
    // En el móvil solo cabe la primera, con su propia cuenta (path-progress.css).
    for (const [seen, css] of [
      [ROW_FACES, 'dquest__more'],
      [1, 'dquest__more dquest__more--narrow'],
    ] as const) {
      if (here.length <= seen) continue
      const more = make('span', css, teamStrings.more(here.length - seen))
      more.ariaHidden = 'true'
      row.faces.append(more)
    }
    row.faces.append(make('span', 'sr-only', `${s.here(names)} ${s.names(names)}`))
  }

  const paintRow = (row: Row, now: Party, here: Character[], fresh: boolean) => {
    const count = now.who.filter((c) => did(c, row.mark)).length
    const done = count === now.who.length
    row.el.toggleAttribute('data-done', done)
    row.check.setAttribute('aria-pressed', String(done))
    row.check.setAttribute(
      'aria-label',
      now.team ? s.markTeam(row.name, count, now.who.length) : s.mark(row.name),
    )
    row.check.title = now.team ? s.tile(count, now.who.length) : ''
    row.check.toggleAttribute('data-fresh', fresh)
    paintFaces(row, here, now)
    return done
  }

  /** El enlace de la barra a una misión (con una sola parada) o a su parada. */
  const barLink = (root: HTMLElement, id: string) =>
    root.querySelector<HTMLElement>(`.dbar__stops a[href="#${id}"]`)

  const paintStops = ({ root, rows }: Page, done: Set<Row>) => {
    for (const row of rows) barLink(root, row.el.id)?.toggleAttribute('data-done', done.has(row))
    for (const stop of root.querySelectorAll<HTMLElement>('.dstop')) {
      const own = rows.filter((row) => stop.contains(row.el))
      if (own.length === 0) continue
      const count = own.filter((row) => done.has(row)).length
      const all = count === own.length
      const text = stop.querySelector<HTMLElement>('.dstop__pc')
      if (text) text.textContent = s.stop(count, own.length)
      text?.toggleAttribute('data-done', all)
      barLink(root, stop.id)?.toggleAttribute('data-done', all)
    }
  }

  const paintBar = ({ root }: Page, next: Row | undefined, { who }: Party) => {
    root.querySelector('.dbar__me')?.remove()
    const stop = next?.el.closest('.dstop')
    const link =
      (next && barLink(root, next.el.id)) ??
      (stop && barLink(root, stop.id)) ??
      root.querySelector('.dbar__egg')
    const me = make('span', 'dbar__me')
    me.ariaHidden = 'true'
    me.dataset.layoutLintIgnore = ''
    me.append(face(who[0]!))
    link?.append(me)
  }

  const paintGo = ({ go }: Page, next: Row | undefined, any: boolean) => {
    if (!go) return
    const [text, href] = !next
      ? [s.again, go.href]
      : any
        ? [s.next(next.name), next.href]
        : [go.text, go.href]
    go.link.querySelector('span')!.textContent = text
    go.link.setAttribute('href', href)
  }

  function paint() {
    settle()
    const now = party()
    if (!page || !now || waiting()) return select?.paint()
    const { root, rows } = page
    const who = `${now.team ?? ''}|${now.active.id}`
    const at = whereabouts(page, now)
    const before = page.before?.who === who ? page.before.done : null
    const done = new Set(rows.filter((row) => now.who.every((c) => did(c, row.mark))))
    for (const row of rows) {
      paintRow(row, now, at.get(row) ?? [], done.has(row) && before !== null && !before.has(row))
    }
    page.before = { who, done }

    const next = rows.find((row) => !done.has(row))
    const percent = percentOf(total(now.who), rows.length * now.who.length)
    paintWho(page, now, rows.length, percent)
    paintStops(page, done)
    paintBar(page, next, now)
    paintGo(page, next, total(now.who) > 0)

    if (!root.hasAttribute('data-who')) {
      root.dataset.who = ''
      // El huevo llega lleno, como lo pintó el servidor, y baja hasta lo que lleva: sin leerlo
      // antes, el navegador juntaría los dos valores y no habría de dónde partir.
      void getComputedStyle(root).getPropertyValue('--pc')
    }
    root.style.setProperty('--pc', String(percent))
    root.dispatchEvent(new Event(WALKED_EVENT))
    select?.paint()
  }

  // ---------- la página, también con la navegación del cliente ----------
  const look = () => {
    const root = document.querySelector<HTMLElement>('.dguide:has(.dwho)')
    if (root === page?.root) return
    select?.close()
    page = root ? enhance(root, toggle) : null
    if (!page) return
    const { who } = page
    who.addEventListener('click', () => open(who))
    data.read()
    paint()
  }
  look()
  const found = (node: Node) =>
    node instanceof Element && (node.matches('.dguide') || node.querySelector('.dguide') !== null)
  const watch = new MutationObserver((records) => {
    if (
      records.some(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes].some(found))
    ) {
      look()
    }
  })
  watch.observe(document.body, { childList: true, subtree: true })

  return () => {
    watch.disconnect()
    select?.close()
    data.stop()
    page = null
    started = false
  }
}
