// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { QuestEnd } from '@/components/game/QuestEnd'
import type { Team } from '@/components/game/team-parts'
import { writeCharacters, type Character } from '@/lib/checklists/progress/character'
import { parseQuestMark } from '@/lib/checklists/progress/quest-mark'

// «Mi equipo» (PREM-9): la isla de Premium en una guía y lo que le da a la página de un logro
// (`wholeTeam`). El servidor de `/api/equipo` y `/api/progress` es un doble: lo que cuenta es qué pide
// la isla, qué escribe y qué dice con cada respuesta.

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

/** Tres misiones de un logro: una, una de dos y otra; el botón abre su menú, como en la página. */
const page = (marks = ['5', '6 7', '8']) => {
  document.body.innerHTML = `<main class="lo"><ol>${marks
    .map((mark) => `<li data-q="${mark}"><button class="opener"></button></li>`)
    .join('')}</ol></main>`
}

let stop: (() => void) | undefined

let wholeTeam: () => Team | null | undefined

async function start() {
  vi.resetModules()
  ;({ wholeTeam } = await import('@/components/game/quest-team'))
  const island = await import('@/components/game/team-island')
  stop = island.startTeam()
}

/** Espera a que la isla sepa lo que dice el servidor. */
const ready = () => vi.waitFor(() => expect(wholeTeam()).toBeTruthy())

const openers = () => [...document.querySelectorAll<HTMLButtonElement>('.opener')]
const markOf = (index: number) =>
  parseQuestMark(openers()[index]!.closest<HTMLElement>('[data-q]')!.dataset.q!)
/** Quién hizo esa misión, según la isla. */
const did = (index: number, list = [LIN, KIWI, GRUMO]) =>
  list.filter((c) => wholeTeam()!.did(c, markOf(index))).map((c) => c.name)
/** Abre el menú de una misión, con los dos que no son el activo. */
const open = (index: number, quest = 'De clase') => {
  openers()[index]!.focus()
  wholeTeam()!.menu(openers()[index]!, markOf(index), quest, {
    who: () => [KIWI, GRUMO],
    label: (name) => `Quién hizo «${name}»`,
    many: () => 'los dos',
  })
}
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
    expect(wholeTeam()).toBeNull()
    expect(gets).toEqual([])
  })
})

describe('la página de un logro', () => {
  beforeEach(() => setCharacters('lin', [LIN, KIWI, GRUMO]))

  it('pide las misiones de la página, partidas en alternativas, y sabe quién las hizo', async () => {
    await start()
    expect(wholeTeam()).toBeUndefined()
    await ready()
    expect(gets).toHaveLength(1)
    expect(new URL(gets[0]!, 'http://x').searchParams.get('q')).toBe('5,6,7,8')
    expect([did(0), did(1), did(2)]).toEqual([['Kiwi', 'Grumo'], ['Kiwi'], ['Grumo']])
  })

  it('lo del activo sale de su progreso del navegador, también cuando cambia', async () => {
    localStorage.setItem(
      'ta-web:progress',
      JSON.stringify({ v: 1, quests: { '7': { o: 'done', at: 1 } } }),
    )
    await start()
    await ready()
    // Una misión con alternativas está hecha con cualquiera de ellas.
    expect(did(1, [LIN])).toEqual(['Lin'])
    const { writeProgress, readProgress } = await import('@/lib/checklists/progress/store')
    const progress = readProgress(localStorage)
    writeProgress(localStorage, { ...progress, quests: { '5': { o: 'done', at: 1 } } })
    expect([did(0, [LIN]), did(1, [LIN])]).toEqual([['Lin'], []])
  })

  it('el menú de una misión marca para un personaje y repinta', async () => {
    await start()
    await ready()
    open(1)
    expect(openers()[1]!.getAttribute('aria-expanded')).toBe('true')
    const dialog = pop()!
    expect(dialog.getAttribute('role')).toBe('dialog')
    expect(dialog.getAttribute('aria-label')).toBe('Quién hizo «De clase»')
    expect(popButtons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Kiwi: hecha. Desmarcar',
      'Grumo: sin hacer. Marcar como hecha',
    ])
    expect(document.activeElement).toBe(popButtons()[0])

    // Grumo no la hizo: se marca la primera de sus misiones, para su personaje.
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
    expect(did(1)).toEqual(['Kiwi', 'Grumo'])
    await vi.waitFor(() => expect(toast()!.textContent).toContain('«De clase» hecha para Grumo'))
    // El foco no se va del botón que se pulsó.
    expect(document.activeElement).toBe(popButtons()[1])
    expect(document.querySelector('.tm-pop__all')!.textContent).toBe('Desmarcar a todos')
  })

  it('una misión que el juego pide entera: a cada uno, las que le faltan', async () => {
    page(['5+6+8'])
    await start()
    await ready()
    expect(did(0)).toEqual([])
    open(0, 'El safari')
    // Kiwi hizo la 5 y la 6; Grumo, la 5 y la 8.
    pop()!.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts.map((p) => [p.profile, p.entries.map((e) => e.key)])).toEqual([
      ['kiwi', ['8']],
      ['grumo', ['6']],
    ])
    expect(did(0)).toEqual(['Kiwi', 'Grumo'])
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(3))
    expect(posts[2]!.entries.map((e) => e.key).sort()).toEqual(['5', '6', '8'])
  })

  it('la marca llega aunque se cambie de página nada más pulsar (keepalive)', async () => {
    await start()
    await ready()
    open(2)
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    const write = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'POST')
    expect(write![1]).toMatchObject({ keepalive: true })
  })

  it('desmarca con la marca de borrado de la misión, y «Deshacer» la vuelve a marcar', async () => {
    await start()
    await ready()
    open(1)
    // Kiwi la hizo con la 6.
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]!.profile).toBe('kiwi')
    expect(posts[0]!.entries).toEqual([
      expect.objectContaining({ kind: 'quest', key: '6', removed: true }),
    ])
    expect(did(1)).toEqual([])
    await vi.waitFor(() => expect(toast()!.textContent).toContain('«De clase» sin hacer para Kiwi'))

    toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]).toMatchObject({
      profile: 'kiwi',
      entries: [{ kind: 'quest', key: '6', value: { o: 'done' } }],
    })
    expect(did(1)).toEqual(['Kiwi'])
  })

  it('«Deshacer» devuelve la misión que estaba a medias, no la borra', async () => {
    kept = { kiwi: { '8': { o: 42, by: { c: 7, s: 'a' } } } }
    await start()
    await ready()
    expect(did(2)).toEqual(['Grumo'])
    open(2)
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(toast()?.textContent).toContain('«De clase» hecha para Kiwi'))
    expect(did(2)).toEqual(['Kiwi', 'Grumo'])

    toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]!.entries).toEqual([
      { kind: 'quest', key: '8', at: expect.any(Number), value: { o: 42, by: { c: 7, s: 'a' } } },
    ])
    expect(did(2)).toEqual(['Grumo'])
  })

  it('«Deshacer» una desmarcada conserva la checklist que la marcó', async () => {
    kept = { kiwi: { '6': { o: 'done', by: { c: 7, s: 'a' } } } }
    await start()
    await ready()
    open(1)
    popButtons()[0]!.click()
    await vi.waitFor(() => expect(toast()?.textContent).toContain('sin hacer para Kiwi'))
    toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]!.entries[0]!.value).toEqual({ o: 'done', by: { c: 7, s: 'a' } })
    expect(did(1)).toEqual(['Kiwi'])
  })

  it('si el servidor no deja escribir, la que estaba a medias sigue a medias', async () => {
    kept = { kiwi: { '8': { o: 42 } } }
    await start()
    await ready()
    postStatus = 403
    open(2)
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
    await ready()
    open(1)
    expect(document.querySelector('.tm-pop__all')!.textContent).toBe('Marcar para todos')
    document.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts.map((p) => p.profile)).toEqual(['grumo'])

    pop()!.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    // Ahora la hicieron todos: el mismo botón desmarca a todos.
    await vi.waitFor(() => expect(posts).toHaveLength(3))
    expect(posts.slice(1).map((p) => p.profile)).toEqual(['kiwi', 'grumo'])
    expect(posts[1]!.entries[0]).toMatchObject({ removed: true })
    expect(did(1)).toEqual([])
  })

  it('«Marcar para todos» de una misión que nadie hizo escribe para los dos y lo dice en plural', async () => {
    server = { lin: [], kiwi: [], grumo: [] }
    await start()
    await ready()
    open(0, 'Seis pies')
    pop()!.querySelector<HTMLButtonElement>('.tm-pop__all')!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts.map((p) => p.profile).sort()).toEqual(['grumo', 'kiwi'])
    await vi.waitFor(() => expect(toast()!.textContent).toContain('«Seis pies» hecha para los dos'))
  })

  it('si el servidor no deja escribir, revierte y lo dice', async () => {
    await start()
    await ready()
    postStatus = 403
    open(2)
    // La «8» la hizo Grumo; Kiwi no.
    popButtons()[0]!.click()
    await vi.waitFor(() =>
      expect(toast()!.textContent).toContain('Sin Premium no puedes marcar con Kiwi.'),
    )
    expect(popButtons()[0]!.getAttribute('aria-pressed')).toBe('false')
    expect(did(2)).toEqual(['Grumo'])
    expect(toast()!.querySelector('.toast__act')).toBeNull()
  })

  it('Escape o el fondo cierran el menú y devuelven el foco a quien lo abrió', async () => {
    await start()
    await ready()
    const [opener] = openers()
    open(0)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(pop()).toBeNull()
    expect(opener!.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(opener)

    open(0)
    document.querySelector<HTMLElement>('.tm-scrim:not([data-closing])')!.click()
    expect(pop()).toBeNull()
    expect(document.activeElement).toBe(opener)
  })

  it('al cambiar de personaje, cuenta el nuevo activo y se vuelve a leer del servidor', async () => {
    await start()
    await ready()
    expect(did(0)).toEqual(['Kiwi', 'Grumo'])
    // El cambio de personaje trae a este navegador el progreso del nuevo activo (switch.ts).
    localStorage.setItem(
      'ta-web:progress',
      JSON.stringify({ v: 1, quests: { '8': { o: 'done', at: 1 } } }),
    )
    setCharacters('kiwi', [LIN, KIWI, GRUMO])
    await vi.waitFor(() => expect(did(2)).toEqual(['Kiwi', 'Grumo']))
    expect(did(0)).toEqual(['Grumo'])
    await vi.waitFor(() => expect(gets).toHaveLength(2))
  })

  it('una lectura que empezó antes de marcar no deshace la marca en pantalla', async () => {
    await start()
    await ready()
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
    await vi.waitFor(() => expect(did(1)).toEqual([]))

    open(1)
    popButtons()[1]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({ profile: 'grumo' })
    release()
    await vi.waitFor(() => expect(gets).toHaveLength(2))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(did(1)).toEqual(['Grumo'])
  })

  it('si el servidor no contesta, no hay equipo ni nada que pintar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 429 }))),
    )
    await start()
    await vi.waitFor(() => expect(wholeTeam()).toBeNull())
    expect(document.querySelector('[data-tm]')).toBeNull()
  })
})

describe('la guía de una misión', () => {
  beforeEach(() => {
    setCharacters('lin', [LIN, KIWI, GRUMO])
    // Propuesta D: «Hecha» vive en el final de la guía, fuera de la cabecera.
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

  it('al final, una fila con los demás de su servidor, y cada uno se marca por él', async () => {
    await start()
    await vi.waitFor(() => expect(document.querySelector('.qd > .tm-row')).not.toBeNull())
    expect(new URL(gets[0]!, 'http://x').searchParams.get('q')).toBe('5')
    const pills = [...document.querySelectorAll<HTMLButtonElement>('.tm-pj')]
    // Primero a quien le falta.
    expect(pills.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Grumo: sin hacer. Marcar como hecha',
      'Kiwi: hecha. Desmarcar',
    ])
    pills[0]!.focus()
    pills[0]!.click()
    await vi.waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({ profile: 'grumo', entries: [{ key: '5' }] })
    // No se mueve de sitio ni pierde el foco.
    expect(document.activeElement).toBe(pills[0])
    expect(pills[0]!.getAttribute('aria-pressed')).toBe('true')
    await vi.waitFor(() => expect(toast()!.textContent).toContain('«Seis pies» hecha para Grumo'))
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
