// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { QuestDock, QuestDoneTag, QuestMarkTop } from '@/components/game/QuestDone'
import { QuestEnd } from '@/components/game/QuestEnd'
import {
  PICK_CHARACTER_EVENT,
  readCharacters,
  writeCharacters,
  type Character,
  type PickCharacter,
} from '@/lib/checklists/progress/character'
import { noteRecent } from '@/lib/checklists/progress/character-list'
import { readProgress } from '@/lib/checklists/progress/store'

// «¿Con quién juegas?» (S10 y S11) sobre el marcado real de la guía, con las dos islas de Premium. El
// menú de la cuenta, que es quien cambia de personaje, es un doble (`account`).

const one = (id: string, server: string | null, name = id[0]!.toUpperCase() + id.slice(1)) =>
  ({
    id,
    name,
    server,
    head: `/img/game/cabezas/${id === 'hugo' ? 'xelor' : 'ocra'}-hombre.webp`,
    readOnly: false,
  }) satisfies Character

const TEAM = ['lin', 'kairo', 'sol'].map((id) => one(id, 'Tal Kasha'))
const MONO = ['hugo', 'vera'].map((id) => one(id, 'Draconiros'))
const ALONE = one('bram', 'Brial')

let done: Record<string, boolean>
/** La misión a medias de cada uno, como la da la cuenta. */
let kept: Record<string, unknown>
let posts: { profile: string; entries: { key: string; removed?: boolean }[] }[]
/** Lo que contesta el menú de la cuenta cuando se le pide otro personaje. */
let account: 'ok' | 'failed' | 'absent'

const onPick = (event: Event) => {
  if (account === 'absent') return
  event.preventDefault()
  const { id, done: settled } = (event as CustomEvent<PickCharacter>).detail
  queueMicrotask(() => {
    if (account === 'ok') {
      const characters = readCharacters(localStorage)!
      // En el mismo orden que `switchCharacter`: primero los últimos usados.
      noteRecent(localStorage, id, characters.active)
      writeCharacters(localStorage, { ...characters, active: id })
    }
    settled?.()
  })
}

const setCharacters = (active: string, list: Character[]) =>
  writeCharacters(localStorage, { v: 1, active, list })

let stop: (() => void) | undefined
async function start() {
  vi.resetModules()
  const quest = await import('@/components/game/quest-done-island')
  const team = await import('@/components/game/team-island')
  quest.startQuestDone()
  stop = team.startTeam()
  await vi.waitFor(() => expect(now()).not.toBeNull())
}

const now = () => document.querySelector<HTMLButtonElement>('.play-now')
/** Lo que dicen las caras de arriba: con quién y cómo va. */
const says = () => [...now()!.querySelectorAll('b, small')].map((node) => node.textContent)
const button = () => document.querySelector<HTMLButtonElement>('.qd__btn--on')!
const row = () => document.querySelector<HTMLElement>('.tm-row')!
const pills = () => [...row().querySelectorAll<HTMLButtonElement>('.tm-pj')]
const dialog = () => document.querySelector<HTMLDialogElement>('dialog.play[open]')
const tile = (key: string) =>
  dialog()!.querySelector<HTMLButtonElement>(`.play__pj[data-pick="${key}"]`)!
const foot = () => dialog()!.querySelector<HTMLButtonElement>('.play__foot')!
const toast = () => document.querySelector('.toast[data-visible]')?.textContent
const isDone = () => JSON.parse(localStorage.getItem('ta-web:progress') ?? '{}').quests?.['5']?.o

async function pick(key: string) {
  if (!dialog()) now()!.click()
  tile(key).click()
  await vi.waitFor(() => expect(dialog()!.querySelector('[aria-busy="true"]')).toBeNull())
}

beforeEach(() => {
  localStorage.clear()
  window.dispatchEvent(new StorageEvent('storage', { key: null }))
  done = {}
  kept = {}
  posts = []
  account = 'ok'
  window.addEventListener(PICK_CHARACTER_EVENT, onPick)
  vi.stubGlobal(
    'fetch',
    vi.fn((_: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts.push(JSON.parse(init.body as string))
        return Promise.resolve(Response.json({ now: 1 }))
      }
      const { list } = readCharacters(localStorage)!
      return Promise.resolve(
        Response.json({
          profiles: list.map(({ id }) => ({
            id,
            done: done[id] ? ['5'] : [],
            ...(kept[id] ? { kept: { '5': kept[id] } } : {}),
          })),
        }),
      )
    }),
  )
  document.body.innerHTML = renderToStaticMarkup(
    <main>
      <header className="qhead qhead--guide">
        <h1 className="qhead__title">Seis pies</h1>
        <QuestDoneTag />
        <div className="qhead__acts">
          <QuestMarkTop id={5} />
        </div>
      </header>
      <span className="qroute__you">
        {/* eslint-disable-next-line @next/next/no-img-element -- el marcador del mapa */}
        <img src="/torre.webp" alt="" />
      </span>
      <QuestEnd id={5} />
      <QuestDock id={5} />
    </main>,
  )
})

afterEach(() => {
  stop?.()
  stop = undefined
  window.removeEventListener(PICK_CHARACTER_EVENT, onPick)
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('con un personaje', () => {
  it('arriba dice con quién y cómo va, y al final salen solo los de su servidor', async () => {
    setCharacters('hugo', [...TEAM, ...MONO, ALONE])
    done = { vera: true }
    await start()
    expect(says()).toEqual(['Juegas con Hugo', 'Draconiros, sin hacer'])
    expect(now()!.getAttribute('aria-label')).toBe(
      'Juegas con Hugo, Draconiros, sin hacer. Cambiar',
    )
    expect(row().querySelector('.tm-row__lbl')!.textContent).toBe(
      'Tus otros personajes en Draconiros',
    )
    expect(pills().map((b) => b.textContent)).toEqual(['Vera'])

    button().click()
    expect(says()).toEqual(['Juegas con Hugo', 'Draconiros, hecha'])
    expect(posts).toEqual([])
  })

  it('el selector enseña a todos por servidor, y «Todos» solo donde se puede jugar en equipo', async () => {
    setCharacters('hugo', [...TEAM, ...MONO, ALONE])
    done = { lin: true }
    await start()
    now()!.click()
    expect(now()!.getAttribute('aria-expanded')).toBe('true')
    const parts = [...dialog()!.querySelectorAll('.play__part')].map((part) => [
      part.querySelector('b')!.textContent,
      part.querySelector('.play__count')?.textContent ?? null,
      ...[...part.querySelectorAll('.play__pj')].map((b) => b.getAttribute('aria-label')),
    ])
    // Primero el servidor con el que se juega.
    expect(parts).toEqual([
      ['Draconiros', 'sin hacer', 'Hugo, sin hacer', 'Vera, sin hacer'],
      ['Brial', null, 'Bram, sin hacer'],
      [
        'Tal Kasha',
        '1 de 3 la hizo',
        'Todo el equipo de Tal Kasha, sin hacer',
        'Lin, hecha',
        'Kairo, sin hacer',
        'Sol, sin hacer',
      ],
    ])
    expect(document.activeElement).toBe(tile('hugo'))
    // Pocos personajes: sin buscador ni pliegues.
    expect(dialog()!.querySelector('input, details')).toBeNull()
  })

  it('elegir a otro cambia el personaje de la web, y toda la página lo sigue', async () => {
    setCharacters('hugo', [...TEAM, ...MONO])
    done = { vera: true }
    await start()
    await pick('vera')
    expect(readCharacters(localStorage)!.active).toBe('vera')
    expect(says()[0]).toBe('Juegas con Vera')
    expect(tile('vera').getAttribute('aria-pressed')).toBe('true')
    expect(tile('hugo').getAttribute('aria-pressed')).toBe('false')
    expect(foot().textContent).toBe('Marcar como hecha con Vera')
    expect(document.querySelector('.qd__who')!.textContent).toBe('Vera')
    expect(document.querySelector('.qdock__who')!.textContent).toBe('Vera')

    // El botón del selector es el del final de la guía.
    foot().click()
    expect(isDone()).toBe('done')
    expect(foot().textContent).toBe('Hecha con Vera')
    expect(foot().getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('.qhead__done')!.textContent).toBe('Hecha · Vera')
  })

  it('si no se puede cambiar, se queda con el que estaba', async () => {
    setCharacters('hugo', [...TEAM, ...MONO])
    await start()
    account = 'failed'
    await pick('*Tal Kasha')
    expect(says()[0]).toBe('Juegas con Hugo')
    expect(tile('hugo').getAttribute('aria-pressed')).toBe('true')
    account = 'absent'
    await pick('vera')
    expect(says()[0]).toBe('Juegas con Hugo')
    expect(toast()).toContain('No pudimos cambiar de personaje')
  })

  it('se abre también desde «Cambiar de personaje», y al cerrar todo queda como estaba', async () => {
    setCharacters('hugo', [...MONO])
    await start()
    const change = document.querySelector<HTMLButtonElement>('.fin .play-change')!
    expect(change.textContent).toBe('Cambiar de personaje')
    change.click()
    expect(change.getAttribute('aria-expanded')).toBe('true')
    dialog()!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(dialog()).toBeNull()
    expect(change.getAttribute('aria-expanded')).toBe('false')
  })
})

describe('con todo el equipo', () => {
  beforeEach(() => setCharacters('lin', [...TEAM, ...MONO]))

  it('las caras que no caben se cuentan, y en el móvil, donde caben menos, con su cuenta', async () => {
    setCharacters('lin', [
      ...TEAM,
      ...['Bruma', 'Taro', 'Iris'].map((name) => ({ ...TEAM[0]!, id: name, name })),
    ])
    await start()
    await pick('*Tal Kasha')
    const who = document.querySelector('.qd__who')!
    expect(who.querySelectorAll('img')).toHaveLength(3)
    expect([...who.querySelectorAll('span')].map((el) => [el.className, el.textContent])).toEqual([
      ['qd__more', '+3'],
      ['qd__more qd__more--narrow', '+4'],
    ])
  })

  it('un toque marca a quien le falta, y volver a tocar solo deshace eso', async () => {
    done = { kairo: true }
    await start()
    await pick('*Tal Kasha')
    expect(readCharacters(localStorage)!.active).toBe('lin')
    expect(says()).toEqual(['Faltan 2', 'Tal Kasha'])
    expect(button().querySelector('.qd__t')!.textContent).toBe('Marcar para los que faltan')
    const top = document.querySelector<HTMLButtonElement>('.qhead__mark')!
    expect(top.textContent).toBe('Marcar para los que faltan')
    expect(document.querySelectorAll('.qd__who img')).toHaveLength(2)
    expect(row().querySelector('.tm-row__lbl')!.textContent).toBe('Tu equipo en Tal Kasha')
    expect(pills().map((b) => b.textContent)).toEqual(['Lin', 'Sol', 'Kairo'])

    button().click()
    // El activo, en el navegador; los demás, en la cuenta. Kairo ya la tenía.
    expect(isDone()).toBe('done')
    await vi.waitFor(() => expect(toast()).toContain('«Seis pies» hecha para Lin y Sol'))
    expect(posts.map((p) => p.profile)).toEqual(['sol'])
    expect(says()).toEqual(['Todos la hicieron', 'Tal Kasha'])
    expect(button().getAttribute('aria-pressed')).toBe('true')
    expect(top.textContent).toBe('Hecha por todo el equipo')
    expect(top.getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('.qhead__done')!.textContent).toBe('Hecha por todo el equipo')

    button().click()
    await vi.waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1]).toMatchObject({ profile: 'sol', entries: [{ key: '5', removed: true }] })
    expect(isDone()).toBeUndefined()
    expect(pills().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true'])
  })

  it.each(['con calma', 'sin esperar a que se guarde'])(
    'volver a tocar, %s, devuelve la que alguien tenía a medias',
    async (pace) => {
      kept = { sol: { o: 42 } }
      await start()
      await pick('*Tal Kasha')
      button().click()
      if (pace === 'con calma') {
        await vi.waitFor(() => expect(toast()).toContain('hecha para'))
      }
      button().click()
      const ofSol = () => posts.filter((p) => p.profile === 'sol')
      await vi.waitFor(() => expect(ofSol()).toHaveLength(2))
      expect(ofSol()[1]!.entries).toMatchObject([{ key: '5', value: { o: 42 } }])
    },
  )

  it('si ya la tenían todos, el botón no la quita: dice cómo', async () => {
    done = { lin: true, kairo: true, sol: true }
    localStorage.setItem(
      'ta-web:progress',
      JSON.stringify({ ...readProgress(localStorage), quests: { '5': { o: 'done', at: 1 } } }),
    )
    await start()
    await pick('*Tal Kasha')
    expect(foot().disabled).toBe(true)
    button().click()
    await vi.waitFor(() => expect(toast()).toBe('Para quitarla, toca abajo a cada personaje.'))
    expect(posts).toEqual([])
  })

  it('«Todos» de otro servidor trae al último de ellos con el que se jugó', async () => {
    setCharacters('hugo', [...TEAM, ...MONO])
    localStorage.setItem('ta-web:recent-characters', '["hugo","sol","lin"]')
    await start()
    await pick('*Tal Kasha')
    expect(readCharacters(localStorage)!.active).toBe('sol')
    expect(says()).toEqual(['Faltan 3', 'Tal Kasha'])
    // Y elegir a uno solo deja de ser el equipo.
    await pick('sol')
    expect(says()).toEqual(['Juegas con Sol', 'Tal Kasha, sin hacer'])
  })

  it('se recuerda al volver, y en el mapa van juntos', async () => {
    localStorage.setItem('ta-web:recent-characters', '["*Tal Kasha","lin"]')
    await start()
    expect(says()).toEqual(['Faltan 3', 'Tal Kasha'])
    expect(document.querySelector('.qroute__you img')!.getAttribute('src')).toBe(TEAM[0]!.head)
    expect(document.querySelectorAll('.qroute__van img')).toHaveLength(2)
    await pick('kairo')
    expect(document.querySelector('.qroute__van')).toBeNull()
  })
})

describe('con muchos personajes', () => {
  const BIG = Array.from({ length: 20 }, (_, i) => one(`t${i}`, 'Tal Kasha', `Tula ${i}`))
  const all = [...BIG, ...MONO, ALONE]

  beforeEach(() => {
    setCharacters('hugo', all)
    localStorage.setItem('ta-web:recent-characters', '["hugo","*Tal Kasha","t3","bram"]')
    done = { t0: true, t1: true }
  })

  it('arriba los últimos con los que se jugó, y un servidor plegado por fila', async () => {
    await start()
    now()!.click()
    const recent = dialog()!.querySelector('.play__pjs--recent')!
    expect([...recent.children].map((b) => b.textContent)).toEqual([
      'HugoDraconiros',
      'TodosTal Kasha',
      'Tula 3Tal Kasha',
      'BramBrial',
    ])
    const rows = [...dialog()!.querySelectorAll('.play__row')]
    expect(rows.map((r) => [r.tagName, r.querySelector('b')!.textContent])).toEqual([
      ['SUMMARY', 'Draconiros'],
      ['BUTTON', 'Brial'],
      ['SUMMARY', 'Tal Kasha'],
    ])
    expect(rows.map((r) => r.querySelector('.play__count')!.textContent)).toEqual([
      'sin hacer',
      'Bram, sin hacer',
      '2 de 20 la hicieron',
    ])
    await pick('t3')
    expect(says()[0]).toBe('Juegas con Tula 3')
    // La lista no se mueve bajo el dedo.
    expect(recent.children[0]!.textContent).toBe('HugoDraconiros')
  })

  it('busca por nombre, clase o servidor; Intro elige al primero y Escape vacía el campo', async () => {
    await start()
    now()!.click()
    const input = dialog()!.querySelector('input')!
    const type = (text: string) => {
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }
    const press = (key: string) =>
      input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    type('xelor')
    expect([...dialog()!.querySelectorAll('.play__pj')].map((b) => b.textContent)).toEqual(['Hugo'])
    expect(dialog()!.querySelector('[role="status"]')!.textContent).toBe('1 personaje')
    type('nadie')
    expect(dialog()!.querySelector('.empty')!.textContent).toBe(
      'Ningún personaje coincide con «nadie».',
    )
    type('tal kasha 7')
    press('Enter')
    await vi.waitFor(() => expect(says()[0]).toBe('Juegas con Tula 7'))
    expect(press('Escape')).toBe(false)
    expect(input.value).toBe('')
    expect(dialog()!.querySelector('.play__pjs--recent')).not.toBeNull()
  })

  it('en un servidor grande salen cuatro caras arriba y ocho al final, y se ven todos si se quiere', async () => {
    setCharacters('t5', all)
    await start()
    expect(now()!.querySelectorAll('.play-now__h')).toHaveLength(4)
    expect(now()!.querySelector('.play-now__more')!.textContent).toBe('+16')
    expect(pills()).toHaveLength(8)
    // Los que la hicieron, al final de la lista.
    expect(pills().every((b) => b.getAttribute('aria-pressed') === 'false')).toBe(true)
    expect(row().querySelector('small')!.textContent).toBe('2 de 19 la hicieron')
    const more = row().querySelector<HTMLButtonElement>('.play-change--all')!
    expect(more.textContent).toBe('Ver los 19')
    more.click()
    expect(pills()).toHaveLength(19)
    expect(more.textContent).toBe('Ver menos')

    await pick('*Tal Kasha')
    expect(says()[0]).toBe('Faltan 18')
    expect(now()!.querySelectorAll('.play-now__h')).toHaveLength(5)
    expect(button().querySelector('.qd__t')!.textContent).toBe('Marcar para los 18 que faltan')
    foot().click()
    await vi.waitFor(() => expect(toast()).toContain('hecha para 18 personajes'))
    expect(posts).toHaveLength(17)
  })

  it('dos con el mismo nombre son dos personajes', async () => {
    setCharacters('a', [one('a', 'Tal Kasha', 'Lin'), one('b', 'Tal Kasha', 'Lin')])
    done = {}
    await start()
    pills()[0]!.click()
    await vi.waitFor(() => expect(posts.map((p) => p.profile)).toEqual(['b']))
    expect(isDone()).toBeUndefined()
  })
})
