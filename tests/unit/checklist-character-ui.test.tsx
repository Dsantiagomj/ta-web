// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { SoulsList, SoulsStrip, SoulsTools } from '@/components/checklist/SoulsParts'
import { startSouls } from '@/components/checklist/souls-ui'
import {
  CHARACTER_KEY,
  type Character,
  writeCharacters,
  PICK_CHARACTER_EVENT,
} from '@/lib/checklists/progress/character'
import { PROGRESS_KEY } from '@/lib/checklists/progress/store'
import { soulsView, type SoulsData } from '@/lib/checklists/souls'
import type { Checklist } from '@/payload-types'

// PREM-1. «Progreso de [personaje]» en la cabecera de una checklist (aquí, la del Ocre): solo
// con dos o más personajes, pide el cambio al menú de la cuenta y, con un personaje de solo ver
// (Premium terminado), no deja marcar y dice por qué.

const data: SoulsData = {
  checklist: {
    id: 9,
    name: 'Almas del Ocre',
    slug: 'lista-ocre',
    description: 'Las almas.',
    kind: 'souls',
    updatedAt: '2026-11-14T00:00:00.000Z',
  } as unknown as Checklist,
  stages: [{ objectives: [{ kind: 'bring', monsterId: 928, text: 'Lleva 1 alma' }] }],
  monsters: { 928: { name: 'Mob Lasponja', levels: [20], boss: true, subAreaId: 1 } },
  subareas: { 1: { name: 'Castillo de Arena', areaName: 'Astrub' } },
  dungeons: [],
  siteUrl: 'https://torrentearcano.com',
}
const view = soulsView(data)

const lin: Character = {
  id: 'lin',
  name: 'Lin',
  server: 'Tal Kasha',
  head: '/l.webp',
  readOnly: false,
}
const kiwi: Character = { id: 'kiwi', name: 'Kiwi', server: null, head: null, readOnly: false }

const characters = (active: string, list: Character[]) =>
  localStorage.setItem(CHARACTER_KEY, JSON.stringify({ v: 1, active, list }))

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const toast = () => $('[data-ck-toast]')!
const soulBox = () => $<HTMLInputElement>('[data-sl-view="stage"] [data-sl-own="928"]')!

let stop: (() => void) | undefined
let picked: string[]
const onPick = (event: Event) => {
  event.preventDefault()
  picked.push((event as CustomEvent<{ id: string }>).detail.id)
}

beforeEach(() => {
  localStorage.clear()
  picked = []
  window.history.replaceState(null, '', '/lista-ocre')
  document.documentElement.setAttribute('data-js', '')
  document.documentElement.removeAttribute('data-ck-ro')
  document.body.innerHTML = renderToStaticMarkup(
    <>
      <header className="ck-head">
        <span className="ck-egg" />
        <div>
          <h1 className="ck-head__t">Almas del Ocre</h1>
        </div>
      </header>
      <main className="ck sl">
        <section className="ck-win sl-win">
          <SoulsStrip view={view} />
          <SoulsTools view={view} />
          <SoulsList view={view} />
        </section>
      </main>
      <div className="ck-toast" role="status" data-ck-toast hidden />
    </>,
  )
})
afterEach(() => {
  stop?.()
  window.removeEventListener(PICK_CHARACTER_EVENT, onPick)
})

describe('«Progreso de» en la cabecera', () => {
  it('sin sesión o con un solo personaje, la cabecera queda como vino del servidor', () => {
    stop = startSouls(view.island)
    expect($('.ck-who')).toBeNull()
    stop()
    characters('lin', [lin])
    stop = startSouls(view.island)
    expect($('.ck-who')).toBeNull()
    expect(document.documentElement.hasAttribute('data-ck-ro')).toBe(false)
  })

  it('con dos, dice de quién es el progreso y deja elegir otro', () => {
    characters('lin', [lin, kiwi])
    window.addEventListener(PICK_CHARACTER_EVENT, onPick)
    stop = startSouls(view.island)

    expect($('.ck-who__l')!.textContent).toBe('Progreso de')
    const chip = $<HTMLButtonElement>('.ck-chip')!
    expect(chip.textContent).toBe('Lin')
    expect(chip.querySelector('img')!.getAttribute('src')).toBe('/l.webp')
    expect($('[data-ck-who-lock]')!.hidden).toBe(true)

    chip.click()
    expect(chip.getAttribute('aria-expanded')).toBe('true')
    const options = [...document.querySelectorAll<HTMLElement>('.ck-who-opt')]
    expect(options.map((o) => [o.textContent, o.getAttribute('aria-checked')])).toEqual([
      ['LinTal Kasha', 'true'],
      // Sin clase, su inicial.
      ['KKiwi', 'false'],
    ])
    expect($('.ck-who__more')!.getAttribute('href')).toBe('/cuenta/personaje')

    options[1]!.click()
    expect(picked).toEqual(['kiwi'])
    expect($('.ck-who__pop')!.hidden).toBe(true)
  })

  it('con cinco o más, la lista lleva buscador y los últimos usados arriba', () => {
    const more = ['Ana', 'Zoe', 'Brumario'].map((name) => ({ ...kiwi, id: name, name }))
    characters('lin', [lin, kiwi, ...more.slice(0, 2)])
    stop = startSouls(view.island)
    const search = () => $<HTMLInputElement>('.ck-who__pop input[type="search"]')!
    const field = () => $('.ck-who__pop .who-find')!
    $<HTMLButtonElement>('.ck-chip')!.click()
    expect(field().hidden).toBe(true)
    $<HTMLButtonElement>('.ck-chip')!.click()

    localStorage.setItem('ta-web:recent-characters', '["lin","Zoe"]')
    characters('lin', [lin, kiwi, ...more])
    window.dispatchEvent(new StorageEvent('storage', { key: CHARACTER_KEY }))
    $<HTMLButtonElement>('.ck-chip')!.click()
    expect(field().hidden).toBe(false)
    const order = () =>
      [...document.querySelectorAll('.ck-who-opt__x b')].map((name) => name.textContent)
    expect([...document.querySelectorAll('.who-group')].map((h) => h.textContent)).toEqual([
      'Recientes',
      'Los demás',
    ])
    expect(order()).toEqual(['Lin', 'Zoe', 'Ana', 'Brumario', 'Kiwi'])

    const type = (value: string) => {
      search().value = value
      search().dispatchEvent(new Event('input', { bubbles: true }))
    }
    const key = (name: string) =>
      search().dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
      )
    type('bru')
    expect(order()).toEqual(['Brumario'])
    key('ArrowDown')
    expect(document.activeElement).toBe($('.ck-who-opt'))
    type('nadie')
    expect($('.ck-who__list [role="status"]')!.textContent).toBe(
      'Ningún personaje coincide con «nadie».',
    )
    // Escape borra lo escrito; otra vez, cierra.
    key('Escape')
    expect(search().value).toBe('')
    expect(order()).toHaveLength(5)
    expect($('.ck-who__pop')!.hidden).toBe(false)
    type('bru')
    key('Escape')
    key('Escape')
    expect($('.ck-who__pop')!.hidden).toBe(true)
  })

  it('el cambio hecho (aquí o en otra pestaña) llega como storage y repinta', () => {
    characters('lin', [lin, kiwi])
    stop = startSouls(view.island)
    characters('kiwi', [lin, kiwi])
    window.dispatchEvent(new StorageEvent('storage', { key: CHARACTER_KEY }))
    expect($('.ck-chip')!.textContent).toBe('KKiwi')
  })

  it('la lista que llega con la cuenta (en esta misma pestaña) pinta la cabecera sin recargar', () => {
    stop = startSouls(view.island)
    expect($('.ck-who')).toBeNull()
    writeCharacters(localStorage, { v: 1, active: 'lin', list: [lin, kiwi] })
    expect($('.ck-chip')!.textContent).toBe('Lin')
    // Premium terminado: la misma lista con Kiwi activo y de solo ver.
    writeCharacters(localStorage, {
      v: 1,
      active: 'kiwi',
      list: [lin, { ...kiwi, readOnly: true }],
    })
    expect($('[data-ck-who-lock]')!.hidden).toBe(false)
    expect(document.documentElement.hasAttribute('data-ck-ro')).toBe(true)
  })

  it('si nadie atiende el cambio (la sesión caducó), lo dice', () => {
    characters('lin', [lin, kiwi])
    stop = startSouls(view.island)
    $<HTMLButtonElement>('.ck-chip')!.click()
    document.querySelectorAll<HTMLElement>('.ck-who-opt')[1]!.click()
    expect(toast().hidden).toBe(false)
    expect(toast().textContent).toBe('Entra otra vez para cambiar de personaje.')
  })
})

describe('un personaje de solo ver (Premium terminado)', () => {
  beforeEach(() => characters('kiwi', [lin, { ...kiwi, readOnly: true }]))

  it('lleva el candado con su aviso y apaga las casillas', () => {
    stop = startSouls(view.island)
    const lock = $('[data-ck-who-lock]')!
    expect(lock.hidden).toBe(false)
    const label = 'Sin Premium puedes ver el progreso de Kiwi, pero no marcar nada.'
    expect(lock.querySelector('button')!.getAttribute('aria-label')).toBe(label)
    expect(lock.querySelector('.ck-who-tip')!.textContent).toBe(label)
    expect(document.documentElement.hasAttribute('data-ck-ro')).toBe(true)
  })

  it('marcar no guarda nada, la casilla vuelve y ofrece cambiar al que sí guarda', () => {
    window.addEventListener(PICK_CHARACTER_EVENT, onPick)
    stop = startSouls(view.island)
    const box = soulBox()
    box.checked = true
    box.dispatchEvent(new Event('change', { bubbles: true }))

    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
    expect(soulBox().checked).toBe(false)
    expect(toast().hidden).toBe(false)
    expect(toast().firstChild!.textContent).toBe('Sin Premium no puedes marcar con Kiwi.')
    const swap = toast().querySelector<HTMLButtonElement>('.ck-toast__act')!
    expect(swap.textContent).toBe('Cambiar a Lin')
    swap.click()
    expect(picked).toEqual(['lin'])
  })

  it('al salir, la página vuelve a dejar marcar', () => {
    stop = startSouls(view.island)
    stop()
    stop = undefined
    expect(document.documentElement.hasAttribute('data-ck-ro')).toBe(false)
    expect($('.ck-who')).toBeNull()
  })
})
