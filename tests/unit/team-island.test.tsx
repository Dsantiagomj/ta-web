// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { NumberedQuests } from '@/components/achievement/AchievementParts'
import { QuestEnd, QuestListLock } from '@/components/game/QuestDone'
import { questDoneStrings } from '@/components/game/quest-done-strings'
import { writeCharacters, type Character } from '@/lib/checklists/progress/character'

// «Mi equipo» (PREM-9): la isla de Premium sobre el marcado real del servidor. El servidor de
// `/api/equipo` y `/api/progress` es un doble: lo que cuenta es qué pide la isla, qué escribe y
// qué pinta con cada respuesta.

const character = (id: string, name: string): Character => ({
  id,
  name,
  server: null,
  head: `/img/cabezas/${id}.webp`,
  readOnly: false,
})
const LIN = character('lin', 'Lin')
const KIWI = character('kiwi', 'Kiwi')
const GRUMO = character('grumo', 'Grumo')

const setCharacters = (active: string, list: Character[]) =>
  writeCharacters(localStorage, { v: 1, active, list })

/** Lo que el servidor dice que hizo cada personaje. */
let server: Record<string, string[]>
/** Las que no son solo «hecha»: a medias, o con la checklist que las marcó. */
let kept: Record<string, Record<string, unknown>>
let postStatus: number
let posts: {
  profile: string
  entries: { kind: string; key: string; value?: unknown; removed?: boolean; at: number }[]
}[]
let gets: string[]

function stubServer() {
  gets = []
  posts = []
  postStatus = 200
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts.push(JSON.parse(init.body as string))
        return Promise.resolve(
          postStatus === 200
            ? Response.json({ now: 1 })
            : Response.json({ error: 'profile_read_only' }, { status: postStatus }),
        )
      }
      gets.push(url)
      const wanted = new URL(url, 'http://x').searchParams.get('q')!.split(',')
      return Promise.resolve(
        Response.json({
          profiles: Object.entries(server).map(([id, done]) => ({
            id,
            done: done.filter((q) => wanted.includes(q)),
            ...(kept[id] && { kept: kept[id] }),
          })),
        }),
      )
    }),
  )
}

const page = () => {
  const list = renderToStaticMarkup(
    <NumberedQuests
      quests={[
        { key: 1, link: false, questIds: [5], children: <p className="lq__t">Seis pies</p> },
        { key: 2, link: false, questIds: [6, 7], children: <p className="lq__t">De clase</p> },
        { key: 3, link: false, questIds: [8], children: <p className="lq__t">La última</p> },
        { key: 4, link: false, children: <p className="lq__t">Sin misión</p> },
      ]}
    />,
  )
  document.body.innerHTML = list
}

let stop: (() => void) | undefined

async function start() {
  vi.resetModules()
  const island = await import('@/components/game/team-island')
  stop = island.startTeam()
}

/** Espera a que la isla haya pintado lo que dice el servidor. */
const painted = () => vi.waitFor(() => expect(document.querySelector('.tm-stack')).not.toBeNull())

const rows = () => [...document.querySelectorAll<HTMLElement>('li.lq__item')]
/** Las filas con misión (la última de la lista no tiene). */
const shown = () => rows().filter((row) => row.dataset.q && !row.hidden)
const stackOf = (index: number) => rows()[index]!.querySelector<HTMLButtonElement>('.tm-stack')!
const chips = () => [...document.querySelectorAll<HTMLElement>('.tm-chip')]
const pop = () => document.querySelector<HTMLElement>('.tm-pop:not([data-closing])')
const popButtons = () => [...pop()!.querySelectorAll<HTMLButtonElement>('.tm-pop__pj')]
const toast = () => document.querySelector('.toast[data-visible]')

beforeEach(() => {
  localStorage.clear()
  server = { lin: [], kiwi: ['5', '6'], grumo: ['5', '8'] }
  kept = {}
  stubServer()
  page()
})

afterEach(() => {
  stop?.()
  stop = undefined
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('quién lo ve', () => {
  it('con un solo personaje no pinta nada ni pide nada', async () => {
    setCharacters('lin', [LIN])
    await start()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(document.querySelector('[data-tm]')).toBeNull()
    expect(gets).toEqual([])
  })

  it('el candado de la lista habla de los otros personajes', () => {
    const lock = renderToStaticMarkup(<QuestListLock />)
    expect(questDoneStrings.lockList).toBe(
      'Con Premium, aquí ves cuáles ya hicieron tú y tus otros personajes.',
    )
    expect(lock).toContain('Con Premium, aquí ves cuáles ya hicieron tú y tus otros personajes.')
  })
})

describe('las listas de misiones', () => {
  beforeEach(() => setCharacters('lin', [LIN, KIWI, GRUMO]))

  it('pide las misiones de la página, partidas en alternativas, y pinta caras y resumen', async () => {
    await start()
    await painted()
    expect(gets).toHaveLength(1)
    expect(new URL(gets[0]!, 'http://x').searchParams.get('q')).toBe('5,6,7,8')

    // Una fila sin misión no lleva caras.
    expect(rows()[3]!.querySelector('.tm-stack')).toBeNull()
    // «5»: la hicieron Kiwi y Grumo. «6 7»: solo Kiwi (6). «8»: solo Grumo.
    expect(stackOf(0).textContent).toContain('Todos la hicieron')
    expect(stackOf(1).textContent).toContain('1 de 2')
    expect(stackOf(1).dataset.state).toBe('some')
    expect(stackOf(2).getAttribute('aria-label')).toBe(
      'Tus otros personajes: 1 de 2 la hicieron. Ver y marcar',
    )
    expect(stackOf(1).querySelectorAll('.tm-stack__h.is-done')).toHaveLength(1)

    // El activo primero, con «(tú)»; luego los demás, con cuánto llevan.
    expect(chips().map((chip) => chip.textContent)).toEqual(['Lin (tú)0/3', 'Kiwi2/3', 'Grumo2/3'])
    expect(chips()[0]!.querySelector('img')!.getAttribute('src')).toBe('/img/cabezas/lin.webp')
  })

  it('con más de tres personajes, tres caras y «+N»', async () => {
    const extra = ['a', 'b', 'c'].map((id) => character(id, id.toUpperCase()))
    setCharacters('lin', [LIN, KIWI, GRUMO, ...extra])
    server = { ...server, a: [], b: [], c: [] }
    await start()
    await painted()
    expect(stackOf(0).querySelectorAll('.tm-stack__h')).toHaveLength(3)
    expect(stackOf(0).querySelector('.tm-stack__more')!.textContent).toBe('+2')
    expect(stackOf(0).textContent).toContain('2 de 5')
  })

  it('cuenta la del activo con su progreso del navegador', async () => {
    localStorage.setItem(
      'ta-web:progress',
      JSON.stringify({ v: 1, quests: { '7': { o: 'done', at: 1 } } }),
    )
    await start()
    await painted()
    // Una fila de alternativas está hecha con cualquiera de sus misiones.
    expect(chips()[0]!.textContent).toBe('Lin (tú)1/3')
  })

  it('el filtro esconde filas y avisa cuando no queda ninguna', async () => {
    await start()
    await painted()
    const filter = (name: string) =>
      [...document.querySelectorAll<HTMLButtonElement>('.tm-filter__b')].find(
        (button) => button.textContent === name,
      )!
    expect(filter('Todas').getAttribute('aria-pressed')).toBe('true')

    // Nadie lleva «Lin»: ninguna misión la hicieron todos.
    filter('Todos la hicieron').click()
    expect(shown()).toHaveLength(0)
    expect(document.querySelector<HTMLElement>('.tm-empty')!.hidden).toBe(false)
    expect(document.querySelector('.tm-empty')!.textContent).toBe(
      'Ninguna misión la hizo todo el equipo todavía.',
    )

    filter('Falta alguien').click()
    expect(shown()).toHaveLength(3)
    expect(document.querySelector<HTMLElement>('.tm-empty')!.hidden).toBe(true)
    expect(filter('Falta alguien').getAttribute('aria-pressed')).toBe('true')
    expect(filter('Todas').getAttribute('aria-pressed')).toBe('false')
  })

  it('el menú de una fila marca para un personaje y repinta', async () => {
    await start()
    await painted()
    const opener = stackOf(1)
    opener.click()

    expect(opener.getAttribute('aria-expanded')).toBe('true')
    const dialog = pop()!
    expect(dialog.getAttribute('role')).toBe('dialog')
    expect(dialog.getAttribute('aria-label')).toBe('Tus otros personajes en «De clase»')
    expect(popButtons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Kiwi: hecha. Desmarcar',
      'Grumo: sin hacer. Marcar como hecha',
    ])
    expect(document.activeElement).toBe(popButtons()[0])

    // Grumo no la hizo: se marca la primera misión de la fila, para su personaje.
    popButtons()[1]!.focus()
    popButtons()[1]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({
      profile: 'grumo',
      entries: [{ kind: 'quest', key: '6', value: { o: 'done' } }],
    })
    expect(typeof posts[0]!.entries[0]!.at).toBe('number')
    expect(popButtons()[1]!.getAttribute('aria-pressed')).toBe('true')
    expect(popButtons()[1]!.textContent).toContain('Grumo')
    expect(stackOf(1).textContent).toContain('Todos la hicieron')
    expect(chips()[2]!.textContent).toBe('Grumo3/3')
    await vi.waitFor(() => expect(toast()!.textContent).toContain('«De clase» hecha para Grumo'))
    // El foco no se va del botón que se pulsó.
    expect(document.activeElement).toBe(popButtons()[1])
    expect(document.querySelector('.tm-pop__all')!.textContent).toBe('Desmarcar a todos')
  })

  it('una fila que el juego pide entera: a cada uno, las que le faltan', async () => {
    document.body.innerHTML = renderToStaticMarkup(
      <NumberedQuests
        quests={[
          {
            key: 1,
            link: false,
            questIds: [5, 6, 8],
            allQuests: true,
            children: <p className="lq__t">El safari</p>,
          },
        ]}
      />,
    )
    await start()
    await painted()
    expect(stackOf(0).textContent).toContain('0 de 2')
    stackOf(0).click()
    // Kiwi hizo la 5 y la 6; Grumo, la 5 y la 8.
    pop()!.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts.map((p) => [p.profile, p.entries.map((e) => e.key)])).toEqual([
      ['kiwi', ['8']],
      ['grumo', ['6']],
    ])
    expect(stackOf(0).textContent).toContain('Todos la hicieron')
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(3))
    expect(posts[2]!.entries.map((e) => e.key).sort()).toEqual(['5', '6', '8'])
  })

  it('la marca llega aunque se cambie de página nada más pulsar (keepalive)', async () => {
    await start()
    await painted()
    stackOf(2).click()
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    const write = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'POST')
    expect(write![1]).toMatchObject({ keepalive: true })
  })

  it('desmarca con la marca de borrado de la misión, y «Deshacer» la vuelve a marcar', async () => {
    await start()
    await painted()
    stackOf(1).click()
    // Kiwi la hizo con la 6.
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]!.profile).toBe('kiwi')
    expect(posts[0]!.entries).toEqual([
      expect.objectContaining({ kind: 'quest', key: '6', removed: true }),
    ])
    expect(stackOf(1).textContent).toContain('0 de 2')
    await vi.waitFor(() => expect(toast()!.textContent).toContain('«De clase» sin hacer para Kiwi'))

    toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]).toMatchObject({
      profile: 'kiwi',
      entries: [{ kind: 'quest', key: '6', value: { o: 'done' } }],
    })
    expect(stackOf(1).textContent).toContain('1 de 2')
  })

  it('«Deshacer» devuelve la misión que estaba a medias, no la borra', async () => {
    kept = { kiwi: { '8': { o: 42, by: { c: 7, s: 'a' } } } }
    await start()
    await painted()
    expect(stackOf(2).textContent).toContain('1 de 2')
    stackOf(2).click()
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(toast()?.textContent).toContain('«La última» hecha para Kiwi'))
    expect(stackOf(2).textContent).toContain('Todos la hicieron')

    toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]!.entries).toEqual([
      { kind: 'quest', key: '8', at: expect.any(Number), value: { o: 42, by: { c: 7, s: 'a' } } },
    ])
    expect(stackOf(2).textContent).toContain('1 de 2')
  })

  it('«Deshacer» una desmarcada conserva la checklist que la marcó', async () => {
    kept = { kiwi: { '6': { o: 'done', by: { c: 7, s: 'a' } } } }
    await start()
    await painted()
    stackOf(1).click()
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(toast()?.textContent).toContain('sin hacer para Kiwi'))
    toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]!.entries[0]!.value).toEqual({ o: 'done', by: { c: 7, s: 'a' } })
    expect(stackOf(1).textContent).toContain('1 de 2')
  })

  it('si el servidor no deja escribir, la que estaba a medias sigue a medias', async () => {
    kept = { kiwi: { '8': { o: 42 } } }
    await start()
    await painted()
    postStatus = 403
    stackOf(2).click()
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(toast()?.textContent).toContain('Sin Premium'))
    postStatus = 200
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(toast()?.textContent).toContain('hecha para Kiwi'))
    toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(3))
    expect(posts[2]!.entries[0]!.value).toEqual({ o: 42 })
  })

  it('«Marcar para todos» escribe para cada personaje al que le falta', async () => {
    await start()
    await painted()
    stackOf(1).click()
    expect(document.querySelector('.tm-pop__all')!.textContent).toBe('Marcar para todos')
    // Fila «6 7»: a Kiwi no le falta, a Grumo sí. Con la «8» faltan los dos si se vacía antes.
    document.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts.map((p) => p.profile)).toEqual(['grumo'])

    pop()!.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    // Ahora la hicieron todos: el mismo botón desmarca a todos.
    await vi.waitFor(() => expect(posts).toHaveLength(3))
    expect(posts.slice(1).map((p) => p.profile)).toEqual(['kiwi', 'grumo'])
    expect(posts[1]!.entries[0]).toMatchObject({ removed: true })
    expect(stackOf(1).textContent).toContain('0 de 2')
  })

  it('«Marcar para todos» de una misión que nadie hizo escribe para los dos y lo dice en plural', async () => {
    server = { lin: [], kiwi: [], grumo: [] }
    await start()
    await painted()
    stackOf(0).click()
    pop()!.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts.map((p) => p.profile).sort()).toEqual(['grumo', 'kiwi'])
    await vi.waitFor(() =>
      expect(toast()!.textContent).toContain('«Seis pies» hecha para tus otros personajes'),
    )
  })

  it('si el servidor no deja escribir, revierte y lo dice', async () => {
    await start()
    await painted()
    postStatus = 403
    stackOf(2).click()
    // La «8» la hizo Grumo; Kiwi no.
    popButtons()[0]!.click()
    await vi.waitFor(() =>
      expect(toast()!.textContent).toContain('Sin Premium no puedes marcar con Kiwi.'),
    )
    expect(popButtons()[0]!.getAttribute('aria-pressed')).toBe('false')
    expect(stackOf(2).textContent).toContain('1 de 2')
    expect(toast()!.querySelector('.toast__act')).toBeNull()
  })

  it('Escape cierra el menú y devuelve el foco a las caras', async () => {
    await start()
    await painted()
    const opener = stackOf(0)
    opener.click()
    expect(pop()).not.toBeNull()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(pop()).toBeNull()
    expect(opener.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(opener)
  })

  it('el fondo cierra el menú', async () => {
    await start()
    await painted()
    stackOf(0).click()
    document.querySelector<HTMLElement>('.tm-scrim')!.click()
    expect(pop()).toBeNull()
    expect(document.activeElement).toBe(stackOf(0))
  })

  it('al cambiar de personaje, se repinta con el nuevo activo', async () => {
    await start()
    await painted()
    expect(chips()[0]!.textContent).toBe('Lin (tú)0/3')
    expect(stackOf(0).querySelectorAll('.tm-stack__h')).toHaveLength(2)

    // El cambio de personaje trae a este navegador el progreso del nuevo activo (switch.ts).
    localStorage.setItem(
      'ta-web:progress',
      JSON.stringify({ v: 1, quests: { '5': { o: 'done', at: 1 }, '6': { o: 'done', at: 1 } } }),
    )
    setCharacters('kiwi', [LIN, KIWI, GRUMO])
    await vi.waitFor(() => expect(chips()[0]!.textContent).toBe('Kiwi (tú)2/3'))
    expect(chips().map((chip) => chip.querySelector('.tm-chip__n')!.textContent)).toEqual([
      'Kiwi (tú)',
      'Lin',
      'Grumo',
    ])
    // Y lo vuelve a leer del servidor.
    await vi.waitFor(() => expect(gets).toHaveLength(2))
  })

  it('una lectura que empezó antes de marcar no deshace la marca en pantalla', async () => {
    await start()
    await painted()
    // La lectura del servidor se queda esperando y contesta con lo de antes de marcar.
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    const real = fetch as unknown as (url: string, init?: RequestInit) => Promise<Response>
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method !== 'POST') await held
        return real(url, init)
      }),
    )
    setCharacters('kiwi', [LIN, KIWI, GRUMO])
    await vi.waitFor(() => expect(chips()[0]!.textContent).toBe('Kiwi (tú)0/3'))

    stackOf(1).click()
    popButtons()[1]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({ profile: 'grumo' })
    release()
    await vi.waitFor(() => expect(gets).toHaveLength(2))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(stackOf(1).textContent).toContain('1 de 2')
  })

  it('cuando cambia el progreso del activo (su propio control), cambian sus cuentas', async () => {
    await start()
    await painted()
    const { writeProgress, readProgress } = await import('@/lib/checklists/progress/store')
    const progress = readProgress(localStorage)
    writeProgress(localStorage, { ...progress, quests: { '5': { o: 'done', at: 1 } } })
    expect(chips()[0]!.textContent).toBe('Lin (tú)1/3')
    // Con el activo de su parte, la «5» ya la hicieron todos.
    const filter = [...document.querySelectorAll<HTMLButtonElement>('.tm-filter__b')]
    filter.find((button) => button.textContent === 'Todos la hicieron')!.click()
    expect(shown()).toHaveLength(1)
  })

  it('si el servidor no contesta, no pinta nada', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 429 }))),
    )
    await start()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(document.querySelector('[data-tm]')).toBeNull()
  })
})

describe('la guía de una misión', () => {
  beforeEach(() => {
    setCharacters('lin', [LIN, KIWI, GRUMO])
    // Propuesta D: «Hecha» vive en la tarjeta del final, fuera de la cabecera.
    document.body.innerHTML = renderToStaticMarkup(
      <>
        <header className="qhead">
          <h1 className="qhead__title">Seis pies</h1>
        </header>
        <QuestEnd id={5} />
      </>,
    )
    server = { lin: [], kiwi: ['5'], grumo: [] }
  })

  it('cuelga de «Hecha» una fila con un botón por personaje', async () => {
    await start()
    await vi.waitFor(() => expect(document.querySelector('.qd > .tm-row')).not.toBeNull())
    expect(new URL(gets[0]!, 'http://x').searchParams.get('q')).toBe('5')
    const pills = [...document.querySelectorAll<HTMLButtonElement>('.tm-pj')]
    expect(pills.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Kiwi: hecha. Desmarcar',
      'Grumo: sin hacer. Marcar como hecha',
    ])
    expect(pills.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    // «Marcar para todos» solo con 2 o más que faltan.
    expect(document.querySelector<HTMLElement>('.tm-all')!.hidden).toBe(true)

    pills[1]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({ profile: 'grumo', entries: [{ key: '5' }] })
    expect(document.querySelectorAll('.tm-pj')[1]!.getAttribute('aria-pressed')).toBe('true')
    await vi.waitFor(() => expect(toast()!.textContent).toContain('«Seis pies» hecha para Grumo'))
  })

  it('«Marcar para todos» aparece con dos que faltan', async () => {
    server = { lin: [], kiwi: [], grumo: [] }
    await start()
    await vi.waitFor(() => expect(document.querySelector('.tm-all')).not.toBeNull())
    const all = document.querySelector<HTMLButtonElement>('.tm-all')!
    expect(all.hidden).toBe(false)
    all.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(all.hidden).toBe(true)
  })

  it('la isla de misiones hechas sigue marcando al personaje activo a su manera', async () => {
    const quest = await import('@/components/game/quest-done-island')
    quest.startQuestDone()
    await start()
    await vi.waitFor(() => expect(document.querySelector('.tm-pj')).not.toBeNull())
    const mine = document.querySelector<HTMLButtonElement>('.qd__btn--on')!
    expect(mine.disabled).toBe(false)
    mine.click()
    expect(mine.getAttribute('aria-pressed')).toBe('true')
    // El control del activo escribe en el navegador, nunca en la cuenta de otro personaje.
    expect(posts).toEqual([])
    expect(JSON.parse(localStorage.getItem('ta-web:progress')!).quests['5']).toMatchObject({
      o: 'done',
    })
  })
})
