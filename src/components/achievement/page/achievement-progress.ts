// Lo que hizo cada personaje en la página de un logro (Premium; docs/agents/design/
// achievements-dofus.md, Achievement progress). Solo la baja quest-done-island.ts, en esta página y con
// sesión Premium. DOM sin React, sobre el marcado del servidor:
//
// - Cada misión: su botón para marcarla y, con todo el equipo, a quién le falta, que abre el menú.
// - El mapa: las hechas y quién espera en cada sitio, que es donde le toca seguir.
// - «Empezar» pasa a «Seguir con la misión 4» y, con todas, al logro que sigue.
// - «Necesitarás»: lo que falta por reunir.
//
// Lo de los demás personajes lo lee y lo guarda team-island.ts (`wholeTeam`); el botón del final, la
// marca junto al título y «¿Con quién juegas?» son los de una guía (quest-done-island.ts, guide-who.ts).

import { hideDone } from '@/components/achievement/hide-done'
import { playerNow, type Player } from '@/components/game/play-now'
import type { QuestPage } from '@/components/game/quest-done-island'
import { onQuestTeam, wholeTeam } from '@/components/game/quest-team'
import { CHECK, face, type Team } from '@/components/game/team-parts'
import { localStore } from '@/lib/browser-storage/storage'
import {
  onCharacterChange,
  readCharacters,
  type Character,
} from '@/lib/checklists/progress/character'
import { onProgressChange } from '@/lib/checklists/progress/follow'
import { isQuestDone } from '@/lib/checklists/progress/quest-done'
import { isMarkDone, parseQuestMark, type QuestMark } from '@/lib/checklists/progress/quest-mark'
import { readProgress } from '@/lib/checklists/progress/store'

import './achievement-progress.css'
import { achievementProgressStrings as s } from './progress-strings'
import { chosenPath, isChoice, pageMark, questRows } from './quest-rows'

/** Cuántas caras caben en una misión y en un sitio del mapa; si son más, la última es «+N». */
const ROW_FACES = 4
const PIN_FACES = 3
/** Lo que se separan del borde del mapa, en píxeles. */
const PIN_AIR = 8

/** Con quién se mira: uno, o todos los del servidor. Sin personajes, `null`: el de este navegador. */
type Who = (Character | null)[]

interface Quest {
  row: HTMLElement
  /** Su lugar en la lista entera, el que usan el mapa y «Necesitarás». */
  index: number
  mark: QuestMark | null
  name: string
  href: string | null
}

/**
 * Un nodo de esta isla. Sin la marca de los de team-island.ts (`make`), que quita los suyos de toda la
 * página al apagarse.
 */
const make = (tag: string, className: string, text = '') => {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}
const makeButton = (className: string) => {
  const button = make('button', className) as HTMLButtonElement
  button.type = 'button'
  return button
}

/** Cambia un texto solo si es otro: así no se anuncia ni se mueve lo que sigue igual. */
const write = (node: Element | null | undefined, text: string) => {
  if (node && node.textContent !== text) node.textContent = text
}

/** Las caras que caben y, si sobran, cuántas más. */
const heads = (list: Character[], room: number) => {
  const shown = list.length > room ? room - 1 : room
  return [
    ...list.slice(0, shown).map(face),
    ...(list.length > shown ? [make('span', 'lo-more', `+${list.length - shown}`)] : []),
  ]
}

export function startAchievementProgress(body: HTMLElement, page: QuestPage): () => void {
  const storage = localStore()
  const root = body.closest<HTMLElement>('.lo')
  if (!storage || !root) return () => {}
  const $ = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector)
  const $$ = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector)]

  const quests: Quest[] = $$('.lo-quest').map((row) => ({
    row,
    index: Number(row.dataset.i),
    mark: row.dataset.q ? parseQuestMark(row.dataset.q) : null,
    name: row.querySelector('h3')!.textContent!,
    href: row.querySelector('h3 a')?.getAttribute('href') ?? null,
  }))
  if (!quests.some(({ mark }) => mark)) return () => {}
  /** Basta con una, la de tu orden: no hay «todas» ni una por la que seguir. */
  const choice = isChoice(root)

  let characters = readCharacters(storage)
  let progress = readProgress(storage)

  /** Si esa misión la hizo. Lo del activo está en el navegador; lo de los demás lo sabe el equipo. */
  const did = (c: Character | null, mark: QuestMark) =>
    !c || c.id === characters?.active
      ? isMarkDone(mark, (id) => isQuestDone(progress, id))
      : (wholeTeam()?.did(c, mark) ?? false)
  const allDid = (who: Who, { mark }: Quest) => mark !== null && who.every((c) => did(c, mark))

  // ---------- las misiones ----------
  interface Controls {
    done: HTMLButtonElement
    /** Solo con todo el equipo. */
    team: HTMLButtonElement | null
    end: HTMLElement
  }
  const controls = new Map<Quest, Controls>()
  /** Con quién se pintó por última vez: el equipo con el que cuentan los botones. */
  let playing: { at: Player; team: Team } | null = null

  const press = ({ mark, name }: Quest) => {
    if (!mark) return
    if (!playing) return page.toggle(mark, name)
    const { at, team } = playing
    const missing = at.mates.filter((c) => !did(c, mark))
    void team.change(
      (missing.length > 0 ? missing : at.mates).map((c) => team.flip(c, mark)),
      name,
      (saved) => (saved.length === 1 ? saved[0]!.c.name : s.many(saved.length, at.mates.length)),
    )
  }

  const controlsOf = (quest: Quest): Controls => {
    let own = controls.get(quest)
    if (!own) {
      const end = make('div', 'lo-quest__end')
      const done = makeButton('lq-done')
      done.innerHTML = `<span class="qd__ck" aria-hidden="true">${CHECK}</span>`
      done.addEventListener('click', () => press(quest))
      end.append(done)
      quest.row.append(end)
      own = { done, team: null, end }
      controls.set(quest, own)
    }
    return own
  }

  const paintTeam = (quest: Quest, own: Controls, mates: Character[], missing: Character[]) => {
    const mark = quest.mark!
    if (!own.team) {
      const button = makeButton('lo-quest__team')
      button.setAttribute('aria-haspopup', 'dialog')
      button.setAttribute('aria-expanded', 'false')
      button.addEventListener('click', () => {
        playing?.team.menu(button, mark, quest.name, {
          who: () => playing?.at.mates ?? [],
          label: s.menuLabel,
          many: (saved) => s.many(saved, playing?.at.mates.length ?? 0),
        })
      })
      own.team = button
      own.end.prepend(button)
    }
    const label = s.rowLabel(
      quest.name,
      missing.map((c) => c.name),
      mates.length,
    )
    own.team.setAttribute('aria-label', label)
    own.team.replaceChildren(
      make('small', '', missing.length ? s.rowMissing(missing.length) : s.rowDone),
      ...heads(missing.length ? missing : mates, ROW_FACES),
    )
  }

  const paintQuest = (quest: Quest, who: Who, next: Quest | undefined) => {
    const { row, mark, name } = quest
    row.toggleAttribute('data-next', quest === next)
    if (!mark) return
    const missing = who.filter((c) => !did(c, mark))
    const on = missing.length === 0
    row.toggleAttribute('data-done', on)
    const own = controlsOf(quest)
    own.done.setAttribute('aria-pressed', String(on))
    const [one] = who
    const label = playing
      ? (on ? s.unmarkRowTeam : s.markRowTeam)(name)
      : (on ? s.unmarkRow : s.markRow)(name, one?.name ?? null)
    own.done.setAttribute('aria-label', label)
    if (playing) paintTeam(quest, own, playing.at.mates, missing as Character[])
    else {
      own.team?.remove()
      own.team = null
    }
  }

  // ---------- «Marcar todas», junto al título de la lista ----------
  const everything = makeButton('lo__every')
  everything.innerHTML = `<span></span><span class="qd__ck" aria-hidden="true">${CHECK}</span>`
  everything.addEventListener('click', () => $('.qd__btn--on')?.click())
  const paintEverything = (mine: Quest[], who: Who) => {
    if (mine.length < 2 || choice) return everything.remove()
    if (!everything.isConnected) $('.lo__sec--quests .lo__head')?.append(everything)
    const on = mine.every((quest) => allDid(who, quest))
    everything.setAttribute('aria-pressed', String(on))
    write(everything.firstElementChild, on ? s.allDone : s.markAll)
  }

  // ---------- «Ocultar las hechas» ----------
  const list = $('.lo__sec--quests')!
  const hide = hideDone(s.hideDone, () => paint())
  const nothing = make('p', 'hd-none', s.allHidden)
  /** Las que se piden por su ancla, desde el mapa o desde fuera: se ven aunque estén hechas. */
  const asked = new Set<HTMLElement>()
  // Sin las de antes a la vista, un lector de pantalla las contaría desde el uno.
  for (const { row } of quests) {
    const number = Number(row.querySelector('.lo-quest__n')?.textContent)
    if (number) (row as HTMLLIElement).value = number
  }
  const paintHidden = (mine: Quest[], now?: boolean) => {
    if (quests.length < 2) return
    if (!hide.node.isConnected) {
      // En un logro de alineamiento, bajo sus ciudades; si no, sobre la lista.
      const cities = list.querySelector('[data-seg="via"][data-cities]')
      ;(cities ?? list.querySelector('.lo__asks') ?? list.querySelector('.lo__head'))!.after(
        hide.node,
      )
    }
    const gone = new Set(
      hide.on
        ? quests
            .filter(({ row }) => row.dataset.done !== undefined && !asked.has(row))
            .map(({ row }) => row)
        : [],
    )
    hide.apply(
      gone,
      () => {
        const empty = mine.length > 0 && mine.every(({ row }) => row.dataset.gone !== undefined)
        if (empty) hide.node.after(nothing)
        else nothing.remove()
      },
      now,
    )
  }
  const reveal = (hash: string) => {
    const target =
      hash.length > 1 ? root.querySelector<HTMLElement>(`#${CSS.escape(hash.slice(1))}`) : null
    if (target?.matches('.lo-quest')) asked.add(target)
    return target?.dataset.gone !== undefined
  }
  reveal(location.hash)
  const onAnchor = (event: MouseEvent) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]')
    if (link && reveal(link.getAttribute('href')!)) paintHidden(shownQuests(), true)
  }
  root.addEventListener('click', onAnchor)

  // ---------- la cabecera ----------
  // Sin misiones comunes hay un botón por vía, y el CSS solo enseña el de la elegida.
  const goes = ($$('.lo__go') as HTMLAnchorElement[]).map((go) => ({
    go,
    begin: go.getAttribute('href')!,
  }))
  const following = $('.fin__next')?.getAttribute('href')
  const paintGo = (next: Quest | undefined, started: boolean, position: string) => {
    const path = chosenPath(root)
    const own = goes.find(({ go }) => go.dataset.path === undefined || go.dataset.path === path)
    if (!own) return
    const { go, begin } = own
    // Hechas todas y sin otro logro después, no queda nada que empezar.
    go.hidden = !next && !following
    if (!started) go.setAttribute('href', begin)
    else if (next) go.setAttribute('href', next.href ?? `#${next.row.id}`)
    else if (following) go.setAttribute('href', following)
    write(go.firstElementChild, !started ? s.begin : next ? s.resume(position) : s.nextAchievement)
  }

  /** Lo que va antes del logro: un visto en lo que ya está hecho. */
  const paintBefore = (who: Who) => {
    for (const line of $$('.lo__before [data-q]')) {
      const mark = parseQuestMark(line.dataset.q!)
      const on = who.every((c) => did(c, mark))
      let tick = line.querySelector<HTMLElement>('.lo-tick')
      if (on && !tick) {
        tick = make('span', 'lo-tick')
        tick.innerHTML = CHECK
        tick.append(make('span', 'sr-only', ` (${s.before})`))
        line.append(tick)
      } else if (!on) tick?.remove()
    }
  }

  // ---------- el mapa ----------
  const paintMap = (mine: Quest[], who: Who, done: Set<number>) => {
    for (const mark of $$('.lo__legs [data-i], .lo-pin__n[data-i]')) {
      mark.toggleAttribute('data-done', done.has(Number(mark.dataset.i)))
    }
    for (const run of $$('.lo-pin__n[data-run]')) {
      const [from, to] = run.dataset.run!.split(' ').map(Number)
      const own = mine.filter(({ index }) => index >= from! && index <= to!)
      run.toggleAttribute('data-done', own.length > 0 && own.every(({ index }) => done.has(index)))
    }
    // Cada uno, donde le toca seguir. Con uno solo y sin nombre no hay cara que poner.
    const here = new Map<number, Character[]>()
    for (const c of who) {
      const next = c && !choice && mine.find(({ mark }) => mark && !did(c, mark))
      if (next) here.set(next.index, [...(here.get(next.index) ?? []), c])
    }
    for (const pin of $$('.lo-pin[data-quests]')) {
      const own = pin.dataset.quests!.split(' ').map(Number)
      const waiting = own.flatMap((index) => here.get(index) ?? [])
      let faces = pin.querySelector<HTMLElement>('.lo-pin__who')
      if (waiting.length === 0) {
        faces?.remove()
        continue
      }
      if (!faces) {
        faces = make('span', 'lo-pin__who')
        pin.querySelector('.lo-pin__at')!.append(faces)
      }
      const signature = waiting.map((c) => c.id).join()
      if (faces.dataset.sig !== signature) {
        faces.dataset.sig = signature
        faces.replaceChildren(...heads(waiting, PIN_FACES))
      }
    }
    turnFaces()
  }
  /** Las caras que se saldrían del mapa por la derecha pasan al otro hombro. */
  const map = $('.lo__map')
  const turnFaces = () => {
    const edge = map ? map.getBoundingClientRect().right - PIN_AIR : 0
    for (const faces of $$('.lo-pin__who')) {
      faces.removeAttribute('data-left')
      faces.toggleAttribute('data-left', faces.getBoundingClientRect().right > edge)
    }
  }

  // Mientras el mapa llega, a la página o a otra vía, sus figuras aún no están en su sitio.
  map?.querySelector('.lo__cam')?.addEventListener('animationend', ({ target, currentTarget }) => {
    if (target === currentTarget) turnFaces()
  })

  // ---------- lo que falta por reunir ----------
  const sentence = make('p', 'lo__left')
  /** Lo que pide cada cosa a uno, sin las misiones que ya hizo. */
  const paintNeeds = (who: Who, started: boolean) => {
    const needs = $('.lo__sec--needs')
    if (!needs) return
    const byIndex = new Map(quests.map((quest) => [quest.index, quest]))
    const pending = (c: Character | null, index: number) => {
      const mark = byIndex.get(index)?.mark
      return !mark || !did(c, mark)
    }
    const path = chosenPath(root)
    let left = false
    for (const item of $$('.lo__sec--needs [data-by]')) {
      const asks = item.dataset.by!.split(' ').map((ask) => ask.split(':').map(Number))
      const { how } = item.dataset
      const each = who.map((c) => {
        const own = asks.filter(([index]) => pending(c, index!))
        const amounts = own.map(([, amount]) => amount!)
        return {
          done: own.length === 0,
          // Lo que no se gasta basta con tenerlo una vez.
          amount: how === 'held' ? Math.max(0, ...amounts) : amounts.reduce((a, b) => a + b, 0),
        }
      })
      const on = each.every(({ done }) => done)
      item.toggleAttribute('data-done', on)
      const own = item.closest<HTMLElement>('[data-path]')?.dataset.path
      if (!on && (own === undefined || own === path)) left = true
      const amounts = each.map(({ amount }) => amount)
      // Un combate lo hace el equipo junto; lo demás lo reúne cada uno.
      const total = how === 'together' ? Math.max(...amounts) : amounts.reduce((a, b) => a + b, 0)
      const quantity = item.querySelector<HTMLElement>('b')
      if (!quantity) continue
      quantity.dataset.all ??= quantity.textContent!
      const unit = quantity.dataset.all.endsWith('×') ? ' ×' : ''
      write(quantity, on || total === 0 ? quantity.dataset.all : `${s.amount(total)}${unit}`)
    }
    for (const part of $$('.lo-need[data-quest]')) {
      part.toggleAttribute(
        'data-done',
        who.every((c) => !pending(c, Number(part.dataset.quest))),
      )
    }
    const [one] = who
    const text = !left
      ? s.leftNone
      : playing
        ? s.leftTeam(playing.at.team!)
        : one
          ? (started ? s.left : s.leftAll)(one.name)
          : ''
    if (!sentence.isConnected) needs.querySelector('.lo__head')!.after(sentence)
    sentence.hidden = !text
    write(sentence, text)
  }

  /** Las comunes y las de la vía elegida. */
  function shownQuests() {
    const shown = new Set(questRows(root!))
    return quests.filter(({ row }) => shown.has(row))
  }

  function paint() {
    const at = playerNow(storage!, characters)
    const team = wholeTeam()
    // Lo de los demás aún se lee: no se dice que les falta lo que no se sabe.
    if (at?.team && team === undefined) return
    playing = at?.team && team ? { at, team } : null
    const who: Who = playing ? playing.at.mates : [at?.active ?? null]
    const mine = shownQuests()
    const next = choice ? undefined : mine.find((quest) => quest.mark && !allDid(who, quest))
    const started = mine.some(({ mark }) => mark && who.some((c) => did(c, mark)))
    for (const quest of quests) paintQuest(quest, who, started ? next : undefined)
    paintEverything(mine, who)
    paintHidden(mine)
    paintGo(next, started, next?.row.querySelector('.lo-quest__n')?.textContent ?? '')
    paintBefore(who)
    paintMap(mine, who, new Set(mine.filter((q) => allDid(who, q)).map(({ index }) => index)))
    paintNeeds(who, started)
  }

  // ---------- las vías ----------
  const box = $('.qd[data-qdone]')
  const choose = () => {
    if (box) box.dataset.qdone = pageMark(root) ?? ''
    page.repaint()
    // El botón de con quién juegas cuenta las misiones de la vía elegida.
    wholeTeam()?.repaint()
    paint()
  }
  const ways = $$('[data-seg="via"] input') as HTMLInputElement[]
  const reread = () => {
    characters = readCharacters(storage)
    progress = readProgress(storage)
    paint()
  }
  // Quien ya va por otra vía llega a la suya.
  const done = (path: string) =>
    quests.filter(({ row, mark }) => row.dataset.path === path && mark && did(null, mark)).length
  if (ways[0]?.checked) {
    const best = ways.reduce((a, b) => (done(b.value) > done(a.value) ? b : a))
    if (best !== ways[0]) {
      best.checked = true
      choose()
    }
  }
  for (const way of ways) way.addEventListener('change', choose)

  const off = [onProgressChange(reread), onCharacterChange(reread), onQuestTeam(paint)]
  paint()
  const resized = new ResizeObserver(turnFaces)
  if (map) resized.observe(map)
  return () => {
    resized.disconnect()
    root.removeEventListener('click', onAnchor)
    for (const stop of off) stop()
    for (const way of ways) way.removeEventListener('change', choose)
  }
}
