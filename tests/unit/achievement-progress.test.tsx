// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AchievementMap } from '@/components/achievement/page/AchievementMap'
import { AchievementNeedList } from '@/components/achievement/page/AchievementNeedList'
import { AchievementQuestList } from '@/components/achievement/page/AchievementQuestList'
import { AchievementTop } from '@/components/achievement/page/AchievementTop'
import { QuestEnd } from '@/components/game/QuestEnd'
import { achievementMap } from '@/lib/achievements/achievement-map'
import type { AchievementNeeds, PageQuest, QuestPath } from '@/lib/achievements/page'
import {
  readCharacters,
  writeCharacters,
  type Character,
} from '@/lib/checklists/progress/character'
import { noteRecent } from '@/lib/checklists/progress/character-list'
import { PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'
import { writeState } from '@/lib/progress-sync/queue'

// Lo que hizo cada personaje en la página de un logro (Premium; docs/agents/design/
// achievements-dofus.md, Achievement progress), sobre el marcado real del servidor y con las islas que
// bajan con sesión Premium.

const none: AchievementNeeds = { items: [], tasks: [], others: [] }
const quest = (index: number, questIds: number[] | undefined, path?: number): PageQuest => ({
  index,
  position: path === undefined ? index + 1 : 4,
  title: `Misión ${index + 1}`,
  href: `/mision-${index + 1}`,
  ...(questIds && { questIds }),
  ...(path !== undefined && { path }),
})
// La tercera, a elegir entre dos (la de clase).
const shared = [quest(0, [1]), quest(1, [2]), quest(2, [3, 33])]
const twoPaths: QuestPath[] = [
  { name: 'Traidor', meta: [], quests: [quest(3, [4], 0)], needs: none },
  { name: 'No traidor', meta: [], quests: [quest(4, [5], 1)], needs: none },
]
const needs: AchievementNeeds = {
  items: [
    {
      item: { name: 'Ginseng' },
      quantity: 5,
      by: [
        { quest: 0, quantity: 3 },
        { quest: 1, quantity: 2 },
      ],
    },
    {
      item: { name: 'Cuerda' },
      quantity: 2,
      held: true,
      by: [
        { quest: 0, quantity: 1 },
        { quest: 1, quantity: 2 },
      ],
    },
  ],
  tasks: [
    {
      quantity: 2,
      label: 'Combate (solo)',
      kind: 'combat',
      by: [
        { quest: 1, quantity: 1 },
        { quest: 2, quantity: 1 },
      ],
    },
  ],
  others: [],
}

function page({
  common = shared,
  paths = [],
  next = true,
}: { common?: PageQuest[]; paths?: QuestPath[]; next?: boolean } = {}) {
  const all = [...common, ...paths.flatMap((path) => path.quests)]
  const map = achievementMap(
    all.map(({ title }, index) => {
      const near = index < 2
      const start = { x: near ? 0 : 5 * index, y: near ? 0 : 12, subAreaId: 1 }
      return {
        title,
        quest: { id: index, startPositions: [start], stages: [] } as never,
        giver: { name: near ? 'Otomai' : `PNJ ${index}` },
      }
    }),
    new Map([[1, { name: 'Astrub', worldId: 1 }]]) as never,
  )
  const shown = [...common, ...(paths[0]?.quests ?? [])]
  const mark = shown.map(({ questIds }) => questIds!.join(' ')).join('+')
  document.body.innerHTML = renderToStaticMarkup(
    <main className="quest lo">
      <header className="lo__top">
        <AchievementTop
          needsId="necesitas"
          view={
            {
              title: 'Primera edición',
              meta: [],
              facts: {
                prerequisites: [{ label: 'La previa', href: '/previa', quest: true, questId: 8 }],
                rewards: { items: [], notes: [] },
              },
              quests: common,
              paths,
              needs,
              start: null,
              breadcrumb: { parents: [], jsonLd: {} },
            } as never
          }
        />
        <AchievementMap slug="logro" map={map} quests={all} media="" />
      </header>
      <div className="lo__body">
        <AchievementQuestList quests={common} paths={paths} />
        <AchievementNeedList id="necesitas" needs={needs} quests={all} paths={[]} />
      </div>
      <QuestEnd
        achievement={paths[0]?.choice ? undefined : { mark, quests: 3 }}
        ending={next ? { next: { kind: 'achievement', title: 'Otro', href: '/otro' } } : {}}
      />
    </main>,
  )
}

const one = (id: string, server = 'Tal Kasha'): Character => ({
  id,
  name: id[0]!.toUpperCase() + id.slice(1),
  server,
  head: `/${id}.webp`,
  readOnly: false,
})
const TEAM = ['lin', 'kairo', 'sol'].map((id) => one(id))

/** Lo que hicieron los demás, y lo que se guardó de ellos. */
let done: Record<string, number[]>
let posts: { profile: string; entries: { key: string; removed?: boolean }[] }[]
const seed = (...ids: number[]) =>
  localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({
      ...readProgress(localStorage),
      quests: Object.fromEntries(ids.map((id) => [id, { o: 'done', at: 1 }])),
    }),
  )
const play = (list: Character[], team = false) => {
  writeCharacters(localStorage, { v: 1, active: list[0]!.id, list })
  if (team) noteRecent(localStorage, '*Tal Kasha', list[0]!.id)
}

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)]
const text = (selector: string) => $(selector)?.textContent?.replace(/\s+/g, ' ').trim()
const rows = () => $$('.lo-quest')
const circle = (n: number) => rows()[n - 1]!.querySelector<HTMLButtonElement>('.lq-done')!
const pressed = () =>
  $$('.lo-quest .lq-done').map((button) => button.getAttribute('aria-pressed') === 'true')
const marked = () =>
  Object.entries(readProgress(localStorage).quests).flatMap(([id, { o }]) =>
    o === 'done' ? [Number(id)] : [],
  )
const toast = () => $('.toast[data-visible]')

let stop: (() => void) | undefined
/** Los personajes cuentan solo con dos o más, como en la web (use-account-start.ts). */
async function start() {
  vi.resetModules()
  const island = await import('@/components/game/quest-done-island')
  island.startQuestDone()
  if ((readCharacters(localStorage)?.list.length ?? 0) > 1) {
    const team = await import('@/components/game/team-island')
    stop = team.startTeam()
  }
  await vi.waitFor(() => expect($('.lq-done')).not.toBeNull())
}

const observers: MutationObserver[] = []
const RealObserver = MutationObserver
beforeEach(() => {
  vi.stubGlobal(
    'MutationObserver',
    class extends RealObserver {
      constructor(callback: MutationCallback) {
        super(callback)
        observers.push(this)
      }
    },
  )
  localStorage.clear()
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
  done = {}
  posts = []
  vi.stubGlobal(
    'fetch',
    vi.fn((_: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts.push(JSON.parse(init.body as string))
        return Promise.resolve(Response.json({ now: 1 }))
      }
      const { list } = readCharacters(localStorage)!
      return Promise.resolve(
        Response.json({ profiles: list.map(({ id }) => ({ id, done: done[id] ?? [] })) }),
      )
    }),
  )
  page()
})
afterEach(() => {
  stop?.()
  stop = undefined
  for (const observer of observers.splice(0)) observer.disconnect()
  // Una prueba sigue un enlace del mapa: su ancla no pasa a la siguiente.
  history.replaceState(null, '', location.pathname)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('«Ocultar las hechas»', () => {
  const toggle = () => $<HTMLButtonElement>('.hd')
  const shown = () =>
    rows()
      .filter((row) => !row.hasAttribute('data-gone'))
      .map((row) => row.querySelector('h3')!.textContent)

  it('apagado se ven todas; encendido, las que faltan, con su número', async () => {
    seed(1)
    play([one('lin')])
    await start()
    expect(toggle()!.textContent).toBe('Ocultar las hechas')
    expect(toggle()!.previousElementSibling!.className).toBe('lo__head')
    expect(shown()).toHaveLength(3)
    toggle()!.click()
    expect(shown()).toEqual(['Misión 2', 'Misión 3'])
    expect(rows().map((row) => row.getAttribute('value'))).toEqual(['1', '2', '3'])
    // Marcar otra se la lleva; con todas, se dice.
    circle(2).click()
    expect(shown()).toEqual(['Misión 3'])
    expect($('.hd-none')).toBeNull()
    circle(3).click()
    expect(shown()).toEqual([])
    expect(text('.hd-none')).toBe('Ya no queda ninguna por hacer.')
    toggle()!.click()
    expect(shown()).toHaveLength(3)
    expect($('.hd-none')).toBeNull()
  })

  it('la que se pide desde el mapa se ve aunque esté hecha', async () => {
    localStorage.setItem('ta-web:ocultar-hechos', '1')
    seed(1, 2)
    play([one('lin')])
    await start()
    expect(shown()).toEqual(['Misión 3'])
    $('.lo__map a[href="#mision-1"]')!.click()
    expect(shown()).toEqual(['Misión 1', 'Misión 3'])
  })

  it('con vías, cuenta la elegida; con el equipo, las que hicieron todos', async () => {
    page({ paths: twoPaths })
    localStorage.setItem('ta-web:ocultar-hechos', '1')
    seed(1, 2, 3, 5)
    done = { kairo: [1, 2, 3, 5], sol: [1, 5] }
    play(TEAM, true)
    await start()
    await vi.waitFor(() => expect(shown()).not.toContain('Misión 1'))
    expect(shown()).toEqual(['Misión 2', 'Misión 3', 'Misión 4'])
  })

  it('una sola misión no lo lleva', async () => {
    page({ common: [quest(0, [1])] })
    play([one('lin')])
    await start()
    expect(toggle()).toBeNull()
  })
})

describe('un personaje en la página de un logro', () => {
  it('cada misión se marca y se desmarca, y vale para toda la web', async () => {
    play([one('lin')])
    await start()
    expect(pressed()).toEqual([false, false, false])
    expect(circle(1).getAttribute('aria-label')).toBe('Marcar «Misión 1» como hecha con Lin')
    circle(1).click()
    expect(marked()).toEqual([1])
    expect(pressed()).toEqual([true, false, false])
    expect(rows()[0]!.hasAttribute('data-done')).toBe(true)
    expect(circle(1).getAttribute('aria-label')).toBe('Desmarcar «Misión 1» con Lin')
    expect(toast()?.textContent).toContain('«Misión 1» hecha')
    circle(1).click()
    expect(marked()).toEqual([])
    // Con uno solo no hay a quién más mirar.
    expect($('.lo-quest__team')).toBeNull()
    expect($('.play-now')).toBeNull()
  })

  it('sin personajes todavía, cuenta el progreso de este navegador', async () => {
    seed(1)
    await start()
    expect(pressed()).toEqual([true, false, false])
    expect(circle(2).getAttribute('aria-label')).toBe('Marcar «Misión 2» como hecha')
    expect($<HTMLElement>('.lo__left')!.hidden).toBe(true)
    expect($('.lo-pin__who')).toBeNull()
  })

  it('«Empezar» sigue donde vas y, con todas, lleva al logro que sigue', async () => {
    play([one('lin')])
    await start()
    const go = () => [text('.lo__go'), $('.lo__go')!.getAttribute('href')]
    expect(go()).toEqual(['Empezar', '/mision-1'])
    expect($('.lo-quest[data-next]')).toBeNull()
    circle(1).click()
    expect(go()).toEqual(['Seguir con la misión 2', '/mision-2'])
    expect($('.lo-quest[data-next]')).toBe(rows()[1])
    circle(2).click()
    circle(3).click()
    expect(go()).toEqual(['Ir al siguiente logro', '/otro'])
    circle(2).click()
    expect(go()).toEqual(['Seguir con la misión 2', '/mision-2'])
  })

  it('sin otro logro después, con todas hechas no queda botón', async () => {
    page({ next: false })
    seed(1, 2, 33)
    play([one('lin')])
    await start()
    expect($<HTMLElement>('.lo__go')!.hidden).toBe(true)
  })

  it('el botón del final marca las que faltan; quitarlo deja las que ya estaban', async () => {
    seed(2)
    play([one('lin')])
    await start()
    const all = $<HTMLButtonElement>('.qd__btn--on')!
    expect(text('.qd__t')).toBe('Marcar todas sus misiones')
    expect(all.getAttribute('aria-label')).toBe('Marcar todas las misiones de «Primera edición»')
    all.click()
    // De la que es a elegir, la primera.
    expect(marked()).toEqual([1, 2, 3])
    expect(text('.qd__t')).toBe('Logro completo')
    expect($<HTMLElement>('.qhead__done')!.hidden).toBe(false)
    expect(text('.qhead__done-t')).toBe('Completo con Lin')
    expect(toast()?.textContent).toContain('«Primera edición» completo')
    all.click()
    expect(marked()).toEqual([2])
    expect(toast()?.textContent).toContain('«Primera edición» vuelve a como estaba')
    toast()!.querySelector('button')!.click()
    expect(marked()).toEqual([1, 2, 3])
  })

  it('lo que se marcó de una vez con un personaje no vale para otro', async () => {
    writeState(localStorage, { v: 1, profile: 'lin' })
    seed(2)
    play([one('lin')])
    await start()
    const all = $<HTMLButtonElement>('.qd__btn--on')!
    all.click()
    // Otro personaje, que ya lo tenía entero.
    writeState(localStorage, { v: 1, profile: 'kairo' })
    seed(1, 2, 3)
    play([one('kairo')])
    window.dispatchEvent(new StorageEvent('storage', { key: null }))
    expect(text('.qd__t')).toBe('Logro completo')
    all.click()
    expect(marked()).toEqual([])
  })

  it('«Marcar todas», junto a la lista, es el mismo botón', async () => {
    play([one('lin')])
    await start()
    expect(text('.lo__every')).toBe('Marcar todas')
    $<HTMLButtonElement>('.lo__every')!.click()
    expect(marked()).toEqual([1, 2, 3])
    expect(text('.lo__every')).toBe('Todas hechas')
    expect($('.lo__every')!.getAttribute('aria-pressed')).toBe('true')
  })

  it('en el mapa, las hechas y su cara donde le toca seguir', async () => {
    seed(1)
    play([one('lin')])
    await start()
    const numbers = $$('.lo-pin__n').map((node) => [node.textContent, 'done' in node.dataset])
    expect(numbers).toEqual(
      expect.arrayContaining([
        ['1', true],
        ['2', false],
        ['3', false],
      ]),
    )
    const faces = () =>
      $$('.lo-pin')
        .filter((pin) => pin.querySelector('.lo-pin__who img'))
        .map((pin) => pin.dataset.quests)
    expect(faces()).toEqual(['0 1'])
    circle(2).click()
    expect(faces()).toEqual(['2'])
    circle(3).click()
    expect(faces()).toEqual([])
  })

  it('«Necesitarás» dice lo que falta: lo que se gasta resta, lo que se tiene no', async () => {
    play([one('lin')])
    await start()
    const amounts = () => $$('[data-view="junto"] li b').map((node) => node.textContent)
    expect(text('.lo__left')).toBe('Todo lo que necesita Lin.')
    expect(amounts()).toEqual(['5 ×', '2 ×', '2 ×'])
    circle(1).click()
    expect(text('.lo__left')).toBe('Lo que le falta a Lin.')
    expect(amounts()).toEqual(['2 ×', '2 ×', '2 ×'])
    circle(2).click()
    expect($$('[data-view="junto"] li').map((node) => 'done' in node.dataset)).toEqual([
      true,
      true,
      false,
    ])
    expect(amounts()).toEqual(['5 ×', '2 ×', '1 ×'])
    circle(3).click()
    expect(text('.lo__left')).toBe('No te falta nada para este logro.')
  })

  it('lo que va antes del logro lleva un visto si ya está hecho', async () => {
    play([one('lin')])
    seed(8)
    await start()
    expect(text('.lo__before .lo-tick')).toBe('(hecha)')
    seed()
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    expect($('.lo__before .lo-tick')).toBeNull()
  })
})

describe('un logro con vías', () => {
  beforeEach(() => page({ paths: twoPaths }))
  const way = (n: number) => $$('[data-seg="via"] input')[n - 1] as HTMLInputElement
  const choose = (n: number) => {
    way(n).checked = true
    way(n).dispatchEvent(new Event('change', { bubbles: true }))
  }

  it('solo cuentan las misiones de la vía elegida', async () => {
    seed(1, 2, 3, 4)
    play([one('lin')])
    await start()
    expect(text('.lo__go')).toBe('Ir al siguiente logro')
    expect(text('.qd__t')).toBe('Logro completo')
    choose(2)
    expect(text('.lo__go')).toBe('Seguir con la misión 4')
    expect($('.lo__go')!.getAttribute('href')).toBe('/mision-5')
    expect(text('.qd__t')).toBe('Marcar todas sus misiones')
    $<HTMLButtonElement>('.qd__btn--on')!.click()
    expect(marked()).toEqual([1, 2, 3, 4, 5])
  })

  it('quien ya va por la otra vía llega a la suya', async () => {
    seed(1, 5)
    play([one('lin')])
    await start()
    expect(way(2).checked).toBe(true)
    expect($('.qd')!.dataset.qdone).toBe('1+2+3 33+5')
  })
})

describe('un logro de alineamiento, sin misiones comunes', () => {
  const cities = (choice = false): QuestPath[] =>
    (['bonta', 'brakmar'] as const).map((city, path) => ({
      name: city,
      city,
      meta: [],
      needs: none,
      ...(choice && { choice: true as const }),
      quests: [quest(path * 2, [path * 2 + 1], path), quest(path * 2 + 1, [path * 2 + 2], path)],
    }))
  const way = (n: number) => $$('[data-seg="via"] input')[n - 1] as HTMLInputElement
  const go = (path: number) => {
    const link = $<HTMLElement>(`.lo__go[data-path="${path}"]`)!
    return [link.textContent, link.getAttribute('href')]
  }

  it('cada ciudad tiene su «Empezar», que sigue donde vas en ella', async () => {
    page({ common: [], paths: cities() })
    play([one('lin')])
    await start()
    expect([go(0), go(1)]).toEqual([
      ['Empezar', '/mision-1'],
      ['Empezar', '/mision-3'],
    ])
    way(2).checked = true
    way(2).dispatchEvent(new Event('change', { bubbles: true }))
    circle(3).click()
    expect(go(0)).toEqual(['Empezar', '/mision-1'])
    expect(go(1)).toEqual(['Seguir con la misión 4', '/mision-4'])
  })

  it('en las órdenes se marca la tuya, sin «Marcar todas» ni una por la que seguir', async () => {
    page({ common: [], paths: cities(true) })
    play([one('lin')])
    await start()
    expect($('.lo__every')).toBeNull()
    circle(2).click()
    expect(marked()).toEqual([2])
    expect($('.lo-quest[data-next]')).toBeNull()
    expect($('.lo__go')).toBeNull()
  })

  it('en las órdenes, con todo el equipo, cada fila dice a quién le falta', async () => {
    page({ common: [], paths: cities(true) })
    done = { kairo: [1], sol: [] }
    play(TEAM, true)
    await start()
    await vi.waitFor(() => expect($$('.lo-quest__team small')[0]?.textContent).toBe('Faltan 2'))
  })
})

describe('con todo el equipo', () => {
  it('cada misión dice a quién le falta y se marca solo para ellos', async () => {
    seed(1)
    done = { kairo: [1, 2], sol: [2] }
    play(TEAM, true)
    await start()
    await vi.waitFor(() => expect($('.lo-quest__team')).not.toBeNull())
    const missing = $$('.lo-quest__team small').map((node) => node.textContent)
    expect(missing).toEqual(['Falta 1', 'Falta 1', 'Faltan 3'])
    expect($('.lo-quest__team')!.getAttribute('aria-label')).toBe(
      '«Misión 1»: falta Sol. Ver quién',
    )
    expect(pressed()).toEqual([false, false, false])
    circle(1).click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]!.profile).toBe('sol')
    expect(pressed()).toEqual([true, false, false])
    await vi.waitFor(() => expect(toast()?.textContent).toContain('«Misión 1» hecha para Sol'))
    expect(rows()[0]!.querySelector('.lo-quest__team small')!.textContent).toBe('Todos')
  })

  it('las caras de la fila abren el menú de todos, el activo incluido', async () => {
    play(TEAM, true)
    await start()
    await vi.waitFor(() => expect($('.lo-quest__team')).not.toBeNull())
    const opener = $<HTMLButtonElement>('.lo-quest__team')!
    opener.click()
    const menu = $('.tm-pop')!
    expect(menu.getAttribute('aria-label')).toBe('Quién hizo «Misión 1»')
    const names = [...menu.querySelectorAll('.tm-pop__pj')].map((node) => node.textContent)
    expect(names).toEqual(['Lin', 'Kairo', 'Sol'])
    menu.querySelector<HTMLButtonElement>('.tm-pop__pj')!.click()
    await vi.waitFor(() => expect(marked()).toEqual([1]))
    menu.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    await vi.waitFor(() => expect(posts.map(({ profile }) => profile)).toEqual(['kairo', 'sol']))
    await vi.waitFor(() => expect(toast()?.textContent).toContain('hecha para 2 personajes'))
    menu.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    await vi.waitFor(() => expect(toast()?.textContent).toContain('todo el equipo'))
    // El mismo botón lo cierra.
    opener.click()
    expect(opener.getAttribute('aria-expanded')).toBe('false')
  })

  it('el botón, la fila del final y las caras dicen cuántas lleva cada uno', async () => {
    seed(1)
    done = { kairo: [1, 2, 3] }
    play(TEAM, true)
    await start()
    await vi.waitFor(() => expect($('.play-now')).not.toBeNull())
    expect(text('.play-now b')).toBe('Faltan 2')
    expect($$('.tm-pj').map((node) => node.textContent)).toEqual([
      'Lin1 de 3',
      'Sol0 de 3',
      'Kairo',
    ])
    expect(text('.qd__t')).toBe('Marcar para los que faltan')
    $<HTMLButtonElement>('.qd__btn--on')!.click()
    await vi.waitFor(() => expect(text('.qhead__done-t')).toBe('Lo tiene todo el equipo'))
    await vi.waitFor(() =>
      expect(toast()?.textContent).toContain('«Primera edición» completo para Lin y Sol'),
    )
  })

  it('lo que falta se suma entre todos, y un combate se hace junto', async () => {
    seed(1)
    play(TEAM, true)
    await start()
    await vi.waitFor(() => expect(text('.lo__left')).toContain('Tal Kasha'))
    expect(text('.lo__left')).toBe('Lo que les falta a tus personajes de Tal Kasha, sumado.')
    expect($$('[data-view="junto"] li b').map((node) => node.textContent)).toEqual([
      '12 ×',
      '6 ×',
      '2 ×',
    ])
  })

  it('con uno solo elegido, el botón dice cuántas lleva', async () => {
    seed(1)
    play(TEAM)
    await start()
    await vi.waitFor(() => expect($('.play-now')).not.toBeNull())
    expect(text('.play-now b')).toBe('Juegas con Lin')
    expect(text('.play-now small')).toBe('Tal Kasha, 1 de 3 misiones')
    expect($('.lo-quest__team')).toBeNull()
  })

  it('si no se puede leer lo de los demás, sigue con el activo', async () => {
    seed(1)
    play(TEAM, true)
    vi.stubGlobal('fetch', () => Promise.reject(new Error('sin red')))
    await start()
    expect(pressed()).toEqual([true, false, false])
    expect($('.lo-quest__team')).toBeNull()
  })
})

it('al salir de la página se apaga y la siguiente vuelve a empezar', async () => {
  seed(1)
  play([one('lin')])
  await start()
  page()
  await vi.waitFor(() => expect($('.lq-done')).not.toBeNull())
  expect(pressed()).toEqual([true, false, false])
})
