// El equipo de verdad en /checklists: pide por dónde va cada personaje de la cuenta
// (GET /api/equipo/checklists), los pone en el mapa y en su lista en lugar del ejemplo y enseña sus
// caras en cada ventana. Solo con Premium y dos personajes o más; team-ui.ts lo carga con import().
import type { StorageLike } from '@/lib/browser-storage/storage'
import { lastTouched } from '@/lib/checklists/poster-progress'
import {
  activeCharacter,
  onCharacterChange,
  readCharacters,
  type Character,
  type Characters,
} from '@/lib/checklists/progress/character'
import { readRecent } from '@/lib/checklists/progress/character-list'
import { readProgress } from '@/lib/checklists/progress/store'
import { onServer, playsAsTeam } from '@/lib/checklists/progress/team-pick'
import {
  TEAM_CHECKLISTS_URL,
  TEAM_SHOWN,
  type TeamMember,
  type TeamRow,
} from '@/lib/checklists/team'
import { characterFigure } from '@/lib/site/character-head'

import { FEW, mapSpots } from './map-spot'
import { teamText as t } from './team-text'

/** Cuántas caras caben en una ventana. */
const HEADS = 4

/**
 * A quién se enseña: el activo, los de su servidor si allí se juega con todos, los últimos usados y
 * los demás, hasta los que caben.
 */
export function shownTeam(characters: Characters, recent: readonly string[]): Character[] {
  const { list } = characters
  const active = activeCharacter(characters)
  const used = recent.flatMap((id) => list.find((c) => c.id === id) ?? [])
  const server = active?.server ?? null
  const mates = playsAsTeam(list, server) ? onServer(list, server) : []
  const order = [
    ...(active ? [active] : []),
    ...used.filter((c) => mates.includes(c)),
    ...mates,
    ...used,
    ...list,
  ]
  return [...new Set(order)].slice(0, TEAM_SHOWN)
}

/** La checklist del mapa: la última que marcaste o, si nadie va por un paso suyo, la de más personajes. */
export function teamChecklist(team: readonly TeamMember[], last?: string): string | undefined {
  const going = new Map<string, number>()
  for (const { checklists } of team) {
    for (const { slug, n } of checklists) if (n) going.set(slug, (going.get(slug) ?? 0) + 1)
  }
  if (last && going.has(last)) return last
  return [...going].sort(([, a], [, b]) => b - a)[0]?.[0]
}

/** Lo que da el servidor de esos personajes; nada si no contesta o la cuenta ya no tiene Premium. */
export async function fetchTeam(ids: string[]): Promise<TeamMember[]> {
  const response = await fetch(`${TEAM_CHECKLISTS_URL}?p=${ids.join(',')}`)
  return response.ok ? ((await response.json()) as { profiles: TeamMember[] }).profiles : []
}

interface Going {
  who: Character
  row?: TeamRow
}

/** Su cara, o su inicial si no tiene clase. */
function headOf({ head, name }: Character): HTMLElement {
  if (!head) return letter(name)
  const img = new Image(64, 64)
  img.src = head
  img.alt = ''
  return img
}
function letter(name: string): HTMLElement {
  const node = document.createElement('span')
  node.className = 'ck-letter'
  node.setAttribute('aria-hidden', 'true')
  node.textContent = name.slice(0, 1).toUpperCase()
  return node
}
const text = (tag: 'b' | 'i' | 'span', content: string, className = '') => {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = content
  return node
}

function figures(going: readonly Going[]): HTMLElement[] {
  const placed = going.flatMap(({ who, row }) => (row?.at && row.n ? [{ who, row }] : []))
  const spots = mapSpots(placed.map(({ row }) => row.at!))
  return placed.map(({ who, row }, i) => {
    const node = document.createElement('div')
    node.className = 'tmap__q'
    node.style.setProperty('--i', String(i))
    node.style.setProperty('--x', `${spots[i]![0]}%`)
    node.style.setProperty('--y', `${spots[i]![1]}%`)
    const figure = characterFigure(who.head)
    const body = figure ? new Image() : letter(who.name)
    if (body instanceof HTMLImageElement) {
      body.src = figure!
      body.alt = ''
    }
    const sign = document.createElement('span')
    sign.append(text('b', who.name), ' ', text('i', t.at(row.n!)))
    node.append(body, sign)
    return node
  })
}

function where(row?: TeamRow): string {
  if (!row) return t.notStarted
  if (row.pct === 100) return t.finished
  return row.n ? t.step(row.n, row.name ?? '') : t.almost
}

/** Una fila de la lista; `you`, la marca que lleva la del ejemplo. */
function rowOf({ who, row }: Going, you: string): HTMLElement {
  const item = document.createElement('li')
  const said = document.createElement('span')
  const step = document.createElement('small')
  step.textContent = where(row)
  said.append(text('b', who.name))
  if (you) {
    const mark = document.createElement('em')
    mark.textContent = you
    said.append(' ', mark)
  }
  said.append(step)
  item.append(headOf(who), said, text('i', t.pct(row?.pct ?? 0)))
  return item
}

/** Las caras de quienes la llevan, en cada ventana. */
function paintWindows(
  windows: HTMLElement,
  shown: readonly Character[],
  team: readonly TeamMember[],
) {
  for (const slot of windows.querySelectorAll<HTMLElement>('[data-team-of]')) {
    const going = shown.flatMap((who) => {
      const row = team
        .find(({ id }) => id === who.id)
        ?.checklists.find(({ slug }) => slug === slot.dataset.teamOf)
      return row ? [{ who, row }] : []
    })
    slot.hidden = going.length === 0
    slot.replaceChildren(
      ...going.slice(0, HEADS).map(({ who, row }) => {
        const one = document.createElement('span')
        const pct = text('b', t.pct(row.pct))
        pct.setAttribute('aria-hidden', 'true')
        if (row.pct === 100) one.dataset.done = ''
        one.append(
          headOf(who),
          pct,
          text('span', `${t.head(who.name, t.pct(row.pct))}. `, 'sr-only'),
        )
        return one
      }),
      ...(going.length > HEADS ? [text('i', t.more(going.length - HEADS))] : []),
    )
  }
}

export interface TeamEnv {
  storage: StorageLike
  load: (ids: string[]) => Promise<TeamMember[]>
}

/** Pone al equipo y lo repinta si cambian los personajes; devuelve con qué pararlo. */
export function startRealTeam(root: HTMLElement, windows: HTMLElement, env: TeamEnv): () => void {
  const map = root.querySelector<HTMLElement>('[data-map="equipo"]')
  const list = root.querySelector<HTMLElement>('[data-list="equipo"]')
  const lead = root.querySelector<HTMLElement>('[data-team-lead]')
  const rest = root.querySelector<HTMLElement>('[data-rest]')
  if (!map || !list || !lead || !rest) return () => {}
  // El ejemplo, para volver a él si la cuenta se queda sin Premium o sin personajes.
  const sample = { map: [...map.childNodes], list: [...list.childNodes], lead: lead.textContent }
  const you = list.querySelector('em')?.textContent ?? ''
  const links = [...root.querySelectorAll<HTMLAnchorElement>('[data-team-go]')]
  const hrefs = links.map((link) => link.getAttribute('href')!)

  const back = () => {
    map.replaceChildren(...sample.map)
    list.replaceChildren(...sample.list)
    lead.textContent = sample.lead
    rest.hidden = true
    links.forEach((link, i) => link.setAttribute('href', hrefs[i]!))
    delete root.dataset.real
    delete map.dataset.many
  }

  const paint = (characters: Characters, shown: Character[], team: TeamMember[]) => {
    paintWindows(windows, shown, team)
    const touched = lastTouched(readProgress(env.storage))
    const last = windows.querySelector<HTMLElement>(`[data-checklist="${touched}"]`)?.dataset.window
    const slug = teamChecklist(team, last)
    const window = slug && windows.querySelector<HTMLElement>(`[data-window="${slug}"]`)
    if (!window) return back()
    const going = shown.map((who): Going => ({
      who,
      row: team.find(({ id }) => id === who.id)?.checklists.find((row) => row.slug === slug),
    }))
    const people = figures(going)
    map.replaceChildren(...people)
    map.toggleAttribute('data-many', people.length > FEW)
    list.replaceChildren(
      ...going.map((one) => rowOf(one, one.who.id === characters.active ? you : '')),
    )
    const name = window.querySelector('.vt__t')?.textContent ?? ''
    lead.textContent = slug === last ? t.last(name) : t.most(name)
    const more = characters.list.length - shown.length
    rest.hidden = more <= 0
    rest.textContent = more > 0 ? t.rest(more) : ''
    const href = window.querySelector('a')?.getAttribute('href')
    if (href) for (const link of links) link.setAttribute('href', href)
    root.dataset.real = ''
  }

  let turn = 0
  const refresh = () => {
    const now = ++turn
    const characters = readCharacters(env.storage)
    const premium = document.documentElement.hasAttribute('data-premium')
    if (!premium || !characters || characters.list.length < 2) {
      paintWindows(windows, [], [])
      return back()
    }
    const shown = shownTeam(characters, readRecent(env.storage))
    env.load(shown.map(({ id }) => id)).then(
      // Solo la última pregunta: cambiar de personaje deprisa no deja al anterior.
      (team) => now === turn && paint(characters, shown, team),
      (error: unknown) => console.error(error),
    )
  }
  const stopFollowing = onCharacterChange(refresh)
  const premiumWatch = new MutationObserver(refresh)
  premiumWatch.observe(document.documentElement, { attributeFilter: ['data-premium'] })
  refresh()
  return () => {
    turn++
    stopFollowing()
    premiumWatch.disconnect()
  }
}
