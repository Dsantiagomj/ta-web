// El buscador y el nivel de /metalogros (docs/agents/design/achievements-dofus.md, Metalogros
// index). Fuera de una zona, lo escrito cambia la lista por los resultados y el nivel deja las zonas
// con algún logro que empiece ahí; dentro de una con muchos logros, los dos filtran sus logros. El
// nivel es el mismo dentro y fuera. DOM sin React.

import { smoothUpdate } from '@/components/ui/view-transition'
import { indexIslandStrings as s } from '@/lib/achievements/index-strings'
import { openBands, startsIn, type Levels } from '@/lib/achievements/metalogros-levels'
import type { IndexSearchData, IndexSearchResult } from '@/lib/achievements/metalogros-search'

import { METALOGROS_BAND_KEY } from '@/lib/browser-storage/metalogros-keys'
import { readText, sessionStore, writeText } from '@/lib/browser-storage/storage'

import type { ZoneMap } from './metalogros-map'

/** Con más logros que estos, la zona lleva buscador y nivel. */
const MANY = 8

type Search = typeof import('@/lib/achievements/metalogros-search')

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const levelsOf = (goal: HTMLElement): Levels | undefined => {
  const [min, max] = (goal.dataset.levels ?? '').split('-').map(Number)
  return min ? [min, max!] : undefined
}
const bandName = (band: string) => {
  const [from, to] = band.split('-')
  return s.band(from!, to!)
}

export interface Find {
  /** Hay algo escrito fuera de las zonas. */
  readonly searching: boolean
  /** Se abrió una zona (o se cerró, con `''`). */
  zone(zone: string): void
  /** El nivel con el que se salió de la página, al volver de un logro. */
  restore(): void
  stop(): void
}

export function find(root: HTMLElement, map: ZoneMap): Find {
  const $ = <T extends HTMLElement>(selector: string, scope: ParentNode = root) =>
    scope.querySelector<T>(selector)!
  const lists = $('.wm__lists')
  const results = $('.wm__results')
  const status = $('#metalogros-st')
  const tools = $('.wm__tools')
  const field = $<HTMLInputElement>('#metalogros-q')
  const inner = $<HTMLInputElement>('#metalogros-qz')
  const clearOf = (input: HTMLInputElement) =>
    $<HTMLButtonElement>('.wm-search__x', input.parentElement!)
  const outerBands = $('.wm__find .wm-level')
  const innerBands = $('.wm-level', tools)
  const radios = (scope: HTMLElement) => [
    ...scope.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
  ]
  const none = document.createElement('p')
  none.className = 'wm-none'
  none.setAttribute('role', 'status')
  const rows = [...root.querySelectorAll<HTMLElement>('.wm-row')]
  const goalsOf = (zone: string) => [
    ...root.querySelectorAll<HTMLElement>(`#${CSS.escape(zone)} .wm-goal`),
  ]
  /** Las que no son de ningún logro: se buscan y se filtran como ellos. */
  const guidesOf = (zone: string) => [
    ...root.querySelectorAll<HTMLElement>(`#${CSS.escape(zone)} .wm-more li`),
  ]
  /** Los publicados: los que se cuentan y se filtran por nivel. */
  const live = (goals: HTMLElement[]) => goals.filter((goal) => goal.dataset.off === undefined)

  const data = JSON.parse($('#metalogros-data').textContent) as IndexSearchData
  let search: Search | null = null
  let loading: Promise<unknown> | null = null
  // El código de la búsqueda llega la primera vez que se usa, no con la página.
  const load = () =>
    (loading ??= import('@/lib/achievements/metalogros-search')
      .then((module) => (search = module))
      .catch(() => (loading = null)))

  let band = ''
  let current = ''

  // ---------- fuera ----------
  const zoneNamed = new Map(data.z.map(([name, anchor]) => [name, anchor]))
  const zoneOf = (result: IndexSearchResult) =>
    result.kind === 'zone' ? result.href.slice(1) : (zoneNamed.get(result.zone) ?? '')

  const resultRow = (result: IndexSearchResult, words: string[]) => {
    const zone = zoneOf(result)
    const inside =
      `<b>${search!.markMatches(result.name, words)}</b>` +
      `<small>${escape(result.off ? s.preparing : result.meta)}</small>`
    return result.off
      ? `<li><div class="wm-result wm-result--off" aria-disabled="true">${inside}</div></li>`
      : `<li><a class="wm-result" href="${escape(result.href)}" data-zone="${zone}">${inside}</a></li>`
  }

  function runSearch() {
    const query = field.value.trim()
    clearOf(field).hidden = !field.value
    if (query.length < 2) {
      if (results.hidden) return
      results.hidden = true
      results.replaceChildren()
      delete root.dataset.search
      status.textContent = ''
      paintBand()
      return
    }
    if (!search) return void load().then(() => search && runSearch())
    const found = search.searchIndex(data, query)
    const words = search.searchWords(query)
    results.innerHTML = (['zone', 'achievement', 'quest'] as const)
      .map((kind) => {
        const own = found.filter((result) => result.kind === kind)
        if (!own.length) return ''
        const list = own.map((result) => resultRow(result, words)).join('')
        return `<section class="wm-list"><h2>${s.groups[kind]}</h2><ul role="list">${list}</ul></section>`
      })
      .join('')
    if (!found.length) {
      const empty = document.createElement('p')
      empty.className = 'wm-none'
      empty.textContent = s.noResults(query)
      results.append(empty)
    }
    results.hidden = false
    root.dataset.search = ''
    status.textContent = found.length ? s.resultsCount(found.length) : s.noResults(query)
    const seen = new Set(found.filter((result) => !result.off).map(zoneOf))
    map.fade((zone) => seen.has(zone))
  }

  /** Las zonas con algún logro que empiece en ese nivel, y cuántos. */
  function paintBand() {
    for (const input of [...radios(outerBands), ...radios(innerBands)]) {
      input.checked = input.value === band
    }
    const kept = new Set<string>()
    for (const row of rows) {
      const zone = row.dataset.zone
      const count = zone
        ? live(goalsOf(zone)).filter((goal) => startsIn(levelsOf(goal), band)).length
        : 0
      const meta = row.querySelector<HTMLElement>('.wm-row__m')
      if (meta) {
        meta.dataset.all ??= meta.textContent
        meta.textContent = band ? s.inBand(count, bandName(band)) : meta.dataset.all
      }
      if (zone && (!band || count > 0)) kept.add(zone)
      row.parentElement!.hidden = !!band && count === 0
    }
    for (const list of lists.querySelectorAll<HTMLElement>(':scope > .wm-list')) {
      list.hidden = !list.querySelector('li:not([hidden])')
    }
    map.fade(band ? (zone) => kept.has(zone) : null)
  }

  // ---------- dentro de una zona ----------
  const questsBy = new Map<string, string[]>()
  for (const [name, , index] of data.q) {
    const href = data.a[index]?.[2]
    if (href) questsBy.set(href, [...(questsBy.get(href) ?? []), name])
  }

  function filterGoals() {
    if (!current || tools.hidden) return
    clearOf(inner).hidden = !inner.value
    const goals = [...goalsOf(current), ...guidesOf(current)]
    const query = inner.value.trim()
    if (query && !search) return void load().then(() => search && filterGoals())
    const matches = query
      ? search!.filterZone(
          goals.map((goal) => ({
            name: goal.querySelector('b, a')!.textContent,
            quests: questsBy.get(goal.querySelector('a')?.getAttribute('href') ?? '') ?? [],
          })),
          query,
        )
      : goals.map(() => ({ shown: true, quest: undefined }))
    // Si todos empiezan en el mismo tramo no hay selector, y el de fuera no esconde nada.
    const own = innerBands.hidden ? '' : band
    let shown = 0
    goals.forEach((goal, index) => {
      const { shown: fits, quest } = matches[index]!
      goal.hidden = !fits || !startsIn(levelsOf(goal), own)
      if (!goal.hidden) shown += 1
      let by = goal.querySelector<HTMLElement>('.wm-goal__by')
      if (!by && quest) {
        by = document.createElement('small')
        by.className = 'wm-goal__by'
        goal.querySelector('.wm-goal__t')!.append(by)
      }
      if (by) by.textContent = quest ? s.byQuest(quest) : ''
    })
    const more = root.querySelector<HTMLElement>(`#${CSS.escape(current)} .wm-more`)
    if (more) more.hidden = !more.querySelector('li:not([hidden])')
    none.textContent = shown ? '' : s.noneHere(own && bandName(own))
  }

  function zone(next: string) {
    current = next
    if (!next) return
    const goals = goalsOf(next)
    const list = goals[0]?.parentElement
    // En Alineamiento son rangos en orden, del 10 al 100: no hay nada que buscar.
    const cities = list?.querySelector('.wm-goal--city')
    const many = live(goals).length > MANY && !!list && !cities
    const guides = guidesOf(next)
    const more = guides[0]?.closest<HTMLElement>('.wm-more')
    for (const row of [...goals, ...guides, ...(more ? [more] : [])]) row.hidden = false
    tools.hidden = !many
    inner.value = ''
    none.textContent = ''
    if (!many) return
    const open = openBands([...live(goals), ...guides].map(levelsOf))
    for (const input of radios(innerBands)) {
      input.disabled = !!input.value && !open.some((one) => one === input.value)
    }
    innerBands.hidden = open.length < 2
    list.before(tools)
    list.after(none)
    filterGoals()
  }

  function setBand(next: string) {
    band = next
    writeText(sessionStore(), METALOGROS_BAND_KEY, band)
    paintBand()
  }

  // ---------- los controles ----------
  const pickBand = (event: Event) => {
    const input = event.target as HTMLInputElement
    if (input.type !== 'radio' || !input.closest('.wm-level')) return
    const outside = !current
    smoothUpdate(() => {
      setBand(input.value)
      if (field.value) {
        field.value = ''
        runSearch()
      }
      filterGoals()
      if (outside) lists.scrollTop = 0
    }, 'zona-filtra')
  }
  const onField = () => runSearch()
  const onInner = () => filterGoals()
  const onFocus = () => void load()
  /** Escape borra lo escrito antes de cerrar nada; Intro abre el resultado si solo queda uno. */
  const onKey = (event: KeyboardEvent) => {
    const input = event.target as HTMLInputElement
    if (event.key === 'Escape' && input.value) {
      event.preventDefault()
      wipe(input)
    } else if (event.key === 'Enter') {
      const links = input === field ? results.querySelectorAll<HTMLElement>('a') : []
      if (links.length === 1) links[0]!.click()
    }
  }
  const wipe = (input: HTMLInputElement) => {
    input.value = ''
    if (input === field) runSearch()
    else filterGoals()
    input.focus()
  }
  const onClear = (event: MouseEvent) => {
    const button = (event.target as Element).closest('.wm-search__x')
    const input = button?.parentElement?.querySelector('input')
    if (input) wipe(input)
  }

  root.addEventListener('change', pickBand)
  root.addEventListener('click', onClear)
  field.addEventListener('input', onField)
  inner.addEventListener('input', onInner)
  for (const input of [field, inner]) {
    input.addEventListener('focus', onFocus)
    input.addEventListener('keydown', onKey)
  }
  // El navegador puede devolver lo escrito y lo elegido al volver atrás.
  band = radios(outerBands).find((input) => input.checked)?.value ?? ''
  if (band) setBand(band)
  if (field.value) runSearch()

  return {
    get searching() {
      return root.dataset.search !== undefined
    },
    zone,
    restore() {
      const saved = readText(sessionStore(), METALOGROS_BAND_KEY)
      if (!saved || !radios(outerBands).some((input) => input.value === saved)) return
      setBand(saved)
      filterGoals()
    },
    stop() {
      root.removeEventListener('change', pickBand)
      root.removeEventListener('click', onClear)
      field.removeEventListener('input', onField)
      inner.removeEventListener('input', onInner)
      for (const input of [field, inner]) {
        input.removeEventListener('focus', onFocus)
        input.removeEventListener('keydown', onKey)
      }
    },
  }
}
