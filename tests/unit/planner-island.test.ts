// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startPlanner } from '@/components/planner/planner-island'
import { writeCharacters } from '@/lib/checklists/progress/character'
import { markQuest } from '@/lib/checklists/progress/quest-done'
import { PROGRESS_KEY, readProgress, writeProgress } from '@/lib/checklists/progress/store'
import type { PlannerData } from '@/lib/planner/types'

// La isla del Planificador sobre el DOM que deja la página: tarjetas con aria-pressed, la ruta,
// el recuento «Te faltan N de M» y el marcado de misiones con el mismo progreso de toda la web.

const quest = (id: number, extra: Partial<PlannerData['quests'][string]> = {}) => ({
  id,
  title: `Misión ${id}`,
  slug: `mision-${id}`,
  level: 10 * id,
  zone: 'Amakna',
  npc: 'Pnj',
  x: 1,
  y: 2,
  giver: null,
  prereqs: [],
  dungeons: [],
  needs: [],
  ...extra,
})

const data: PlannerData = {
  dofus: [
    { slug: 'esmeralda', name: 'Dofus Esmeralda', egg: null, rows: [[1], [2, 3]], dungeons: [] },
    { slug: 'purpura', name: 'Dofus Púrpura', egg: null, rows: [[4], [5]], dungeons: [] },
  ],
  quests: {
    '1': quest(1),
    '2': quest(2, { dungeons: [9] }),
    '3': quest(3),
    '4': quest(4, { dungeons: [9], zone: 'Astrub' }),
    '5': quest(5, { slug: null, zone: null, npc: null, x: null, y: null, prereqs: [6] }),
    '6': quest(6),
  },
  dungeons: { '9': { id: 9, name: 'Mazmorra del Bwork', boss: null, level: null } },
  items: {},
}

// La lista de compras: Esmeralda pide la misión 1 (cuerda x3, anillo sin cantidad) y la 2 (cuerda
// x2, en la misma zona); Púrpura, la 4 (pluma, en otra zona) y la 5 queda sin lugar fijo.
const shopData: PlannerData = {
  ...data,
  quests: {
    ...data.quests,
    '1': quest(1, {
      needs: [
        { item: 10, quantity: 3 },
        { item: 11, quantity: null, detail: 'opcional' },
      ],
    }),
    '2': quest(2, { needs: [{ item: 10, quantity: 2 }], dungeons: [] }),
    '4': quest(4, { zone: 'Astrub', needs: [{ item: 12, quantity: 1 }], dungeons: [] }),
  },
  items: {
    '10': { id: 10, name: 'Cuerda', icon: null },
    '11': { id: 11, name: 'Anillo', icon: null },
    '12': { id: 12, name: 'Pluma', icon: null },
  },
}

let root: HTMLElement
let stop: () => void

const mount = (planner: PlannerData = data, characters: string[] = []) => {
  document.body.innerHTML = `<main data-plan-root>
    <p data-plan-who hidden></p>
    <ul data-plan-grid>
      ${planner.dofus
        .map(
          (d) =>
            `<li><button type="button" data-pick="${d.slug}" aria-pressed="false"><span data-plan-note></span></button></li>`,
        )
        .join('')}
    </ul>
    <div data-plan-out></div>
  </main>`
  root = document.querySelector('main')!
  stop = startPlanner(root, planner, characters)
}

const out = () => root.querySelector('[data-plan-out]')!
const card = (slug: string) => root.querySelector<HTMLButtonElement>(`[data-pick="${slug}"]`)!
const note = (slug: string) => card(slug).querySelector('[data-plan-note]')!.textContent

/** /api/progress de mentira: lo que la cuenta tiene de los personajes de la página. */
let account: unknown[]
const api = vi.fn(async (_url: string, init?: RequestInit) =>
  Response.json(init?.method === 'POST' ? { now: 1 } : { entries: account, now: 1 }),
)

beforeEach(() => {
  account = []
  api.mockClear()
  vi.stubGlobal('fetch', api)
  localStorage.clear()
  window.history.replaceState(null, '', '/planificador')
})
afterEach(() => {
  stop?.()
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('startPlanner', () => {
  it('si leer lo guardado falla, arranca sin nada elegido en vez de romperse', () => {
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key: string) => {
      if (key.startsWith('ta-web:planner')) throw new Error('bloqueado')
      return null
    })
    try {
      mount()
      expect(out().textContent).toBe('Elige al menos un Dofus y aquí sale la ruta.')
    } finally {
      read.mockRestore()
    }
  })

  it('sin Dofus elegidos, el estado vacío y «Te faltan N de M» en cada tarjeta', () => {
    mount()
    expect(out().textContent).toBe('Elige al menos un Dofus y aquí sale la ruta.')
    expect(card('esmeralda').getAttribute('aria-pressed')).toBe('false')
    expect(note('esmeralda')).toBe('Te faltan 2 de 2')
  })

  it('elegir un Dofus lo guarda con la clave sin personajes y arma la ruta', () => {
    mount()
    card('esmeralda').click()
    expect(card('esmeralda').getAttribute('aria-pressed')).toBe('true')
    expect(JSON.parse(localStorage.getItem('ta-web:planner')!).picks).toEqual(['esmeralda'])
    // La fila 2 es de alternativas (2 o 3): solo planea la primera.
    expect(out().querySelectorAll('.plan-row')).toHaveLength(2)
    expect(out().querySelector('.plan-sum')!.textContent).toBe('2 misiones en 1 parada.')
    expect(out().querySelector('.plan-stop__t')!.textContent).toBe('Parada 1 · Amakna')
    card('esmeralda').click()
    expect(out().textContent).toBe('Elige al menos un Dofus y aquí sale la ruta.')
  })

  it('con personajes guarda por personaje y muestra «Progreso de …»', () => {
    localStorage.setItem(
      'ta-web:character',
      JSON.stringify({
        v: 1,
        active: 'c1',
        list: [{ id: 'c1', name: 'Lin', server: null, head: null, readOnly: false }],
      }),
    )
    mount()
    card('purpura').click()
    expect(JSON.parse(localStorage.getItem('ta-web:planner:c1')!).picks).toEqual(['purpura'])
    expect(localStorage.getItem('ta-web:planner')).toBeNull()
    expect(root.querySelector('[data-plan-who]')!.textContent).toBe('Progreso de Lin')
  })

  it('?dofus=<slug> lo añade a los elegidos al llegar y quita el parámetro', () => {
    window.history.replaceState(null, '', '/planificador?dofus=purpura')
    mount()
    expect(card('purpura').getAttribute('aria-pressed')).toBe('true')
    expect(window.location.search).toBe('')
  })

  it('con dos Dofus que piden la misma mazmorra, una parada «Mazmorras juntas»', () => {
    mount()
    card('esmeralda').click()
    card('purpura').click()
    const stopTitle = out().querySelector('.plan-stop--dun .plan-stop__n')!.textContent
    expect(stopTitle).toMatch(/^Parada \d · Mazmorras juntas$/)
    expect(out().querySelector('.plan-stop--dun .plan-stop__c')!.textContent).toBe(
      'Te ahorras 1 pasada',
    )
    expect(out().querySelector('.plan-run__k')!.textContent).toBe(
      'Una vez, cuenta para 2 misiones: Misión 2 y Misión 4',
    )
    out().querySelector<HTMLButtonElement>('[data-plan-run]')!.click()
    expect(out().querySelector('[data-plan-run]')!.getAttribute('aria-pressed')).toBe('true')
    expect(JSON.parse(localStorage.getItem('ta-web:planner')!).runs).toHaveLength(1)
  })

  it('marcar una misión escribe el progreso de toda la web, avisa y se puede deshacer', () => {
    vi.useFakeTimers()
    mount()
    card('esmeralda').click()
    out().querySelector<HTMLButtonElement>('[data-plan-done="1"]')!.click()
    expect(readProgress(localStorage).quests['1']).toMatchObject({ o: 'done' })
    const toast = document.querySelector('.toast[data-visible]')!
    expect(toast.textContent).toContain('«Misión 1» hecha')
    vi.advanceTimersByTime(500)
    expect(out().querySelectorAll('.plan-row')).toHaveLength(1)
    expect(note('esmeralda')).toBe('Te faltan 1 de 2')
    expect(out().querySelector('.plan-did summary')!.textContent).toBe(
      'Ya hechas de estos Dofus (1)',
    )
    toast.querySelector<HTMLButtonElement>('.toast__act')!.click()
    expect(readProgress(localStorage).quests['1']).toBeUndefined()
    expect(out().querySelectorAll('.plan-row')).toHaveLength(2)
  })

  it('marcar no borra lo que otra pestaña guardó, aunque su aviso no haya llegado', () => {
    mount()
    card('esmeralda').click()
    const other = markQuest(readProgress(localStorage), 4, true, 1)
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(other))
    out().querySelector<HTMLButtonElement>('[data-plan-done="1"]')!.click()
    expect(Object.keys(readProgress(localStorage).quests).sort()).toEqual(['1', '4'])
  })

  it('si otra pestaña ya la había marcado, no ofrece deshacer lo que no hizo este botón', () => {
    mount()
    card('esmeralda').click()
    const other = markQuest(readProgress(localStorage), 1, true, 1)
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(other))
    out().querySelector<HTMLButtonElement>('[data-plan-done="1"]')!.click()
    const toast = document.querySelector('.toast[data-visible]')!
    expect(toast.textContent).toContain('«Misión 1» hecha')
    expect(toast.querySelector('.toast__act')).toBeNull()
    expect(readProgress(localStorage).quests['1']?.at).toBe(1)
  })

  it('al volver con atrás enseña lo que otra página marcó', () => {
    mount()
    card('esmeralda').click()
    const other = markQuest(readProgress(localStorage), 1, true, 1)
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(other))
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    expect(note('esmeralda')).toBe('Te faltan 1 de 2')
  })

  it('«Desmarcar» deshace una hecha desde «Ya hechas»', () => {
    writeProgress(localStorage, markQuest(readProgress(localStorage), 1, true, 1))
    mount()
    card('esmeralda').click()
    expect(out().querySelectorAll('.plan-row')).toHaveLength(1)
    out().querySelector<HTMLButtonElement>('[data-plan-undo="1"]')!.click()
    expect(out().querySelectorAll('.plan-row')).toHaveLength(2)
  })

  it('un personaje de solo ver no puede marcar', () => {
    localStorage.setItem(
      'ta-web:character',
      JSON.stringify({
        v: 1,
        active: 'c1',
        list: [{ id: 'c1', name: 'Lin', server: null, head: null, readOnly: true }],
      }),
    )
    mount()
    card('esmeralda').click()
    const button = out().querySelector<HTMLButtonElement>('[data-plan-done="1"]')!
    expect(button.disabled).toBe(true)
    button.click()
    expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
  })

  it('el progreso que escribe otra cosa recalcula la ruta', () => {
    mount()
    card('esmeralda').click()
    writeProgress(localStorage, markQuest(readProgress(localStorage), 2, true, 1))
    // 2 hecha: la fila de alternativas (2 o 3) está hecha.
    expect(out().querySelectorAll('.plan-row')).toHaveLength(1)
    expect(note('esmeralda')).toBe('Te faltan 1 de 2')
  })

  it('una misión sin guía es texto, una sin lugar fijo lo dice y un requisito lleva su etiqueta', () => {
    mount()
    card('purpura').click()
    const row = (id: number) => out().querySelector(`[data-quest="${id}"]`)!
    expect(row(5).querySelector('.lq__t a')).toBeNull()
    expect(row(5).querySelector('.lq__t')!.textContent).toBe('Misión 5')
    expect(row(5).querySelector('.lq__k')!.textContent).toBe('Nivel 50 · Sin lugar fijo')
    expect(row(6).querySelector('.plan-tag')!.textContent).toBe('Requisito')
    expect(row(4).textContent).not.toContain('Requisito')
  })
})

describe('la lista de compras', () => {
  const tab = (view: string) => root.querySelector<HTMLButtonElement>(`[data-plan-view="${view}"]`)!
  const rows = () => [...out().querySelectorAll('.shop-row')]
  const names = () => rows().map((r) => r.querySelector('.shop-row__t')!.textContent)
  const row = (id: number) => out().querySelector<HTMLElement>(`[data-shop-row="${id}"]`)!
  const owned = () => JSON.parse(localStorage.getItem('ta-web:planner')!).owned
  const open = (planner = shopData) => {
    mount(planner)
    card('esmeralda').click()
    card('purpura').click()
    tab('compras').click()
  }

  it('dos pestañas: «Tu ruta» por defecto, y cambiar guarda ?vista= en la dirección', () => {
    mount(shopData)
    card('esmeralda').click()
    const list = root.querySelector('[role="tablist"]')!
    expect(
      [...list.querySelectorAll('[role="tab"]')].map((t) => t.firstChild!.textContent),
    ).toEqual(['Tu ruta', 'Lista de compras'])
    expect(tab('ruta').getAttribute('aria-selected')).toBe('true')
    expect(out().querySelectorAll('.plan-row')).toHaveLength(2)
    tab('compras').click()
    expect(tab('compras').getAttribute('aria-selected')).toBe('true')
    expect(tab('ruta').getAttribute('aria-selected')).toBe('false')
    expect(window.location.search).toBe('?vista=compras')
    expect(out().querySelector('.plan-row')).toBeNull()
    expect(rows().length).toBeGreaterThan(0)
    expect(document.activeElement).toBe(tab('compras'))
    tab('ruta').click()
    expect(window.location.search).toBe('')
    expect(out().querySelectorAll('.plan-row')).toHaveLength(2)
  })

  it('?vista=compras abre la lista al llegar', () => {
    window.history.replaceState(null, '', '/planificador?vista=compras&dofus=esmeralda')
    mount(shopData)
    expect(tab('compras').getAttribute('aria-selected')).toBe('true')
    expect(rows()).toHaveLength(2)
    expect(window.location.search).toBe('?vista=compras')
  })

  it('la pestaña de la lista lleva cuántos objetos faltan', () => {
    mount(shopData)
    expect(tab('compras').querySelector('.plan-tabs__n')).toBeNull()
    card('esmeralda').click()
    expect(tab('compras').querySelector('.plan-tabs__n')!.textContent).toBe('2')
    card('purpura').click()
    expect(tab('compras').querySelector('.plan-tabs__n')!.textContent).toBe('3')
  })

  it('sin Dofus, o sin objetos en la ruta, los estados vacíos', () => {
    mount(shopData)
    tab('compras').click()
    expect(out().textContent).toBe('Elige al menos un Dofus y aquí sale lo que necesitas.')
    stop()
    mount(data)
    card('esmeralda').click()
    tab('compras').click()
    expect(out().textContent).toBe('Las misiones que te faltan no piden ningún objeto.')
  })

  it('el resumen, cada fila con su total, detalle y «Para …» con las cantidades', () => {
    open()
    expect(out().querySelector('.plan-sum')!.textContent).toBe(
      'Te faltan 3 objetos para las 3 misiones de tu ruta que piden algo. Marca lo que ya tienes.',
    )
    expect(row(10).querySelector('.shop-row__t')!.textContent).toBe('5 × Cuerda')
    expect(row(11).querySelector('.shop-row__t')!.textContent).toBe('Anillo')
    expect(row(11).querySelector('.shop-row__d')!.textContent).toBe('opcional')
    expect(row(10).querySelector('.shop-row__k')!.textContent).toBe(
      'Para Misión 1 (3) y Misión 2 (2)',
    )
    expect(row(10).querySelector('.shop-row__k a')!.getAttribute('href')).toBe('/mision-1')
    expect(row(12).querySelector('.shop-row__k')!.textContent).toBe('Para Misión 4')
    // Sin cantidad o con una sola, no hay contador.
    expect(row(11).querySelector('.shop-qty')).toBeNull()
    expect(row(12).querySelector('.shop-qty')).toBeNull()
    expect(row(10).querySelector('.shop-qty__of')!.textContent).toBe('de 5')
  })

  it('«Por parada» agrupa bajo la primera parada; «Todo junto» va de la A a la Z', () => {
    open()
    const heads = [...out().querySelectorAll('.shop-stop')].map((s) => [
      s.querySelector('.plan-stop__n')!.textContent,
      s.querySelector('.plan-stop__t')!.textContent,
      [...s.querySelectorAll('.shop-row__t')].map((r) => r.textContent),
    ])
    expect(heads).toEqual([
      ['Antes de la parada 1', 'Amakna', ['5 × Cuerda', 'Anillo']],
      ['Antes de la parada 2', 'Astrub', ['1 × Pluma']],
    ])
    const group = out().querySelector('[role="radiogroup"]')!
    expect(group.querySelector('[aria-checked="true"]')!.textContent).toBe('Por parada')
    group.querySelector<HTMLButtonElement>('[data-shop-group="todo"]')!.click()
    expect(names()).toEqual(['Anillo', '5 × Cuerda', '1 × Pluma'])
    expect(out().querySelector('.shop-stop')).toBeNull()
    expect(document.activeElement!.getAttribute('data-shop-group')).toBe('todo')
  })

  it('+ y − cambian cuántos tienes y lo guardan en la clave del planificador', () => {
    open()
    const plus = () => row(10).querySelector<HTMLButtonElement>('[data-shop-step="1"]')!
    const minus = () => row(10).querySelector<HTMLButtonElement>('[data-shop-step="-1"]')!
    expect(minus().disabled).toBe(true)
    plus().click()
    plus().click()
    expect(owned()).toEqual({ '10': 2 })
    expect(row(10).querySelector<HTMLInputElement>('.shop-qty__in')!.value).toBe('2')
    expect(row(10).querySelector('.shop-bar .progress__fill')!.getAttribute('style')).toBe(
      '--ratio:0.4',
    )
    // El foco se queda en el botón que se usó.
    expect(document.activeElement).toBe(plus())
    minus().click()
    expect(owned()).toEqual({ '10': 1 })
    minus().click()
    expect(owned()).toEqual({})
    expect(JSON.parse(localStorage.getItem('ta-web:planner')!).picks).toEqual([
      'esmeralda',
      'purpura',
    ])
  })

  it('escribir un número lo guarda, dentro de 0 y el total', () => {
    open()
    const input = () => row(10).querySelector<HTMLInputElement>('.shop-qty__in')!
    input().value = '3'
    input().dispatchEvent(new Event('change', { bubbles: true }))
    expect(owned()).toEqual({ '10': 3 })
    input().value = 'abc'
    input().dispatchEvent(new Event('change', { bubbles: true }))
    expect(owned()).toEqual({})
    input().value = '2'
    input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(owned()).toEqual({ '10': 2 })
    expect(input().getAttribute('inputmode')).toBe('numeric')
  })

  it('llegar al total pasa el objeto a «Ya lo tienes» con aviso y «Deshacer» que devuelve lo de antes', () => {
    vi.useFakeTimers()
    open()
    row(10).querySelector<HTMLInputElement>('.shop-qty__in')!.value = '2'
    row(10)
      .querySelector('.shop-qty__in')!
      .dispatchEvent(new Event('change', { bubbles: true }))
    expect(owned()).toEqual({ '10': 2 })
    row(10).querySelector<HTMLButtonElement>('[data-shop-got]')!.click()
    expect(owned()).toEqual({ '10': 5 })
    const toast = document.querySelector('.toast[data-visible]')!
    expect(toast.textContent).toContain('Ya tienes Cuerda')
    expect(row(10).hasAttribute('data-leaving')).toBe(true)
    vi.advanceTimersByTime(500)
    expect(names()).toEqual(['Anillo', '1 × Pluma'])
    expect(out().querySelector('.plan-did summary')!.textContent).toBe('Ya lo tienes (1)')
    expect(tab('compras').querySelector('.plan-tabs__n')!.textContent).toBe('2')
    toast.querySelector<HTMLButtonElement>('.toast__act')!.click()
    expect(owned()).toEqual({ '10': 2 })
    expect(names()).toContain('5 × Cuerda')
    expect(row(10).querySelector<HTMLInputElement>('.shop-qty__in')!.value).toBe('2')
  })

  it('el tick de un objeto sin cantidad vale uno; «Desmarcar» lo devuelve a la lista', () => {
    vi.useFakeTimers()
    open()
    row(11).querySelector<HTMLButtonElement>('[data-shop-got]')!.click()
    vi.advanceTimersByTime(500)
    expect(owned()).toEqual({ '11': 1 })
    expect(out().querySelector('.plan-did li')!.textContent).toBe('AnilloDesmarcar')
    out().querySelector<HTMLButtonElement>('[data-shop-ungot="11"]')!.click()
    expect(owned()).toEqual({})
    expect(names()).toContain('Anillo')
    expect(out().querySelector('.plan-did')).toBeNull()
  })

  it('con todo en mano, el resumen lo dice y no hay «Copiar»', () => {
    vi.useFakeTimers()
    mount(shopData)
    card('purpura').click()
    tab('compras').click()
    row(12).querySelector<HTMLButtonElement>('[data-shop-got]')!.click()
    vi.advanceTimersByTime(500)
    expect(out().querySelector('.plan-sum')!.textContent).toBe(
      'Ya tienes todo lo que piden las misiones de tu ruta.',
    )
    expect(out().querySelector('[data-shop-copy]')).toBeNull()
    expect(out().querySelector('.plan-did')!.hasAttribute('open')).toBe(true)
    expect(out().querySelector('.shop-foot')!.textContent).toBe(
      'Cuando marcas una misión como hecha, lo que pedía sale de la lista.',
    )
  })

  it('«Copiar lo que falta» escribe el texto en el portapapeles y avisa', async () => {
    localStorage.setItem(
      'ta-web:character',
      JSON.stringify({
        v: 1,
        active: 'c1',
        list: [{ id: 'c1', name: 'Lin', server: null, head: null, readOnly: false }],
      }),
    )
    localStorage.setItem(
      'ta-web:planner:c1',
      JSON.stringify({ picks: ['esmeralda'], runs: [], owned: { '10': 2 } }),
    )
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    mount(shopData)
    tab('compras').click()
    out().querySelector<HTMLButtonElement>('[data-shop-copy]')!.click()
    expect(writeText).toHaveBeenCalledWith('Lista de compras de Lin\n3 × Cuerda\nAnillo')
    await Promise.resolve()
    await Promise.resolve()
    expect(document.querySelector('.toast[data-visible]')!.textContent).toContain('Lista copiada')
  })

  it('si el navegador no deja copiar la lista, lo dice', async () => {
    localStorage.setItem('ta-web:planner', JSON.stringify({ picks: ['esmeralda'], runs: [] }))
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    mount(shopData)
    tab('compras').click()
    out().querySelector<HTMLButtonElement>('[data-shop-copy]')!.click()
    await vi.waitFor(() =>
      expect(document.querySelector('.toast[data-visible]')?.textContent).toBe(
        'No se pudo copiar la lista. Selecciónala aquí y cópiala a mano.',
      ),
    )
  })

  it('un personaje de solo ver ve la lista con todo desactivado', () => {
    localStorage.setItem(
      'ta-web:character',
      JSON.stringify({
        v: 1,
        active: 'c1',
        list: [{ id: 'c1', name: 'Lin', server: null, head: null, readOnly: true }],
      }),
    )
    localStorage.setItem(
      'ta-web:planner:c1',
      JSON.stringify({ picks: ['esmeralda'], runs: [], owned: { '11': 1 } }),
    )
    mount(shopData)
    tab('compras').click()
    const controls = [
      ...out().querySelectorAll<HTMLButtonElement | HTMLInputElement>(
        '[data-shop-step], .shop-qty__in, [data-shop-got], [data-shop-ungot]',
      ),
    ]
    expect(controls.length).toBeGreaterThan(3)
    expect(controls.every((c) => c.disabled)).toBe(true)
    row(10).querySelector<HTMLButtonElement>('[data-shop-got]')!.click()
    expect(JSON.parse(localStorage.getItem('ta-web:planner:c1')!).owned).toEqual({ '11': 1 })
  })

  it('marcar una misión hecha en la ruta saca sus objetos de la lista y de la pestaña', () => {
    vi.useFakeTimers()
    mount(shopData)
    card('esmeralda').click()
    expect(tab('compras').querySelector('.plan-tabs__n')!.textContent).toBe('2')
    out().querySelector<HTMLButtonElement>('[data-plan-done="1"]')!.click()
    vi.advanceTimersByTime(500)
    // La 1 se va: queda la cuerda x2 de la misión 2 y desaparece el anillo.
    expect(tab('compras').querySelector('.plan-tabs__n')!.textContent).toBe('1')
    tab('compras').click()
    expect(names()).toEqual(['2 × Cuerda'])
  })

  it('si guardar o leer falla no se rompe: los conteos valen mientras la página siga abierta', () => {
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation((key: string) => {
      if (key.startsWith('ta-web:planner')) throw new Error('bloqueado')
      return null
    })
    const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('lleno')
    })
    try {
      mount(shopData)
      card('esmeralda').click()
      tab('compras').click()
      row(10).querySelector<HTMLButtonElement>('[data-shop-step="1"]')!.click()
      expect(row(10).querySelector<HTMLInputElement>('.shop-qty__in')!.value).toBe('1')
    } finally {
      read.mockRestore()
      write.mockRestore()
    }
  })

  it('un estado viejo sin owned ni dungeons carga y se completa al guardar sin tocar picks ni runs', () => {
    localStorage.setItem('ta-web:planner', JSON.stringify({ picks: ['esmeralda'], runs: ['x@1'] }))
    mount(shopData)
    tab('compras').click()
    row(10).querySelector<HTMLButtonElement>('[data-shop-step="1"]')!.click()
    expect(JSON.parse(localStorage.getItem('ta-web:planner')!)).toEqual({
      picks: ['esmeralda'],
      runs: ['x@1'],
      owned: { '10': 1 },
      dungeons: [],
    })
  })
})

// «Antes de empezar» (S7): las mazmorras que piden los Dofus en «Necesitarás» y ninguna misión
// de la ruta pide. Esmeralda pide Bwork (9: ya la pide su misión 2, no entra), Kwak (7) y una por
// nivel (Malefíscof 4 o Fraktal 5); Púrpura pide Kwak otra vez.
describe('«Antes de empezar»', () => {
  const dun = (id: number, name: string, level: number | null) => ({
    id,
    name,
    boss: null,
    level,
  })
  const beforeData: PlannerData = {
    ...data,
    dofus: [
      {
        ...data.dofus[0]!,
        dungeons: [
          { options: [{ dungeon: 9 }] },
          { options: [{ dungeon: 7 }] },
          {
            options: [
              { dungeon: 4, range: 'Nivel 80 al 114' },
              { dungeon: 5, range: 'Nivel 115 al 139' },
            ],
          },
        ],
      },
      { ...data.dofus[1]!, dungeons: [{ options: [{ dungeon: 7 }] }] },
    ],
    dungeons: {
      ...data.dungeons,
      '7': dun(7, 'Mazmorra del Kwak', 10),
      '4': dun(4, 'Malefíscof', 80),
      '5': dun(5, 'Fraktal', 115),
    },
  }
  const stopEl = () => out().querySelector('.plan-stop--pre')
  const rows = () => [...out().querySelectorAll('.plan-pre')]
  const toastEl = () => document.querySelector('.toast[data-visible]')!
  const markKwak = () => out().querySelector<HTMLButtonElement>('[data-plan-pre="7"]')!.click()

  it('abre la ruta con la parada y el resto se renumera', () => {
    mount(beforeData)
    card('esmeralda').click()
    const stops = [...out().querySelectorAll('.plan-stops > .plan-stop')]
    expect(stops[0]).toBe(stopEl())
    expect(stopEl()!.querySelector('.plan-stop__n')!.textContent).toBe(
      'Parada 1 · Antes de empezar',
    )
    expect(stopEl()!.querySelector('.plan-stop__t')!.textContent).toBe('Mazmorras de tus Dofus')
    expect(stopEl()!.querySelector('.plan-pre__lead')!.textContent).toBe(
      'Tus Dofus piden estas mazmorras y ninguna misión de la ruta te manda a ellas.',
    )
    expect(stops[1]!.querySelector('.plan-stop__t')!.textContent).toBe('Parada 2 · Amakna')
    // Las tarjetas siguen contando solo misiones.
    expect(note('esmeralda')).toBe('Te faltan 2 de 2')
  })

  it('las filas van por nivel: nombre, nivel y los huevos de quien la pide; la de nivel, una sola', () => {
    mount(beforeData)
    card('esmeralda').click()
    card('purpura').click()
    expect(rows()).toHaveLength(2)
    const [kwak, level] = rows() as HTMLElement[]
    expect(kwak!.querySelector('.plan-run__t')!.textContent).toBe('Mazmorra del Kwak')
    expect(kwak!.querySelector('.plan-run__k')!.textContent).toBe('Nivel 10')
    // Sin huevo, el nombre del Dofus hace de etiqueta; los dos lo piden.
    expect(kwak!.querySelector('.plan-for')!.getAttribute('aria-label')).toBe(
      'Para Dofus Esmeralda y Dofus Púrpura',
    )
    expect(kwak!.querySelector('button')!.getAttribute('aria-label')).toBe(
      'Marcar «Mazmorra Kwak» como hecha',
    )
    expect(level!.querySelector('.plan-run__t')!.textContent).toBe('Una de estas, según tu nivel')
    expect([...level!.querySelectorAll('.plan-opts li')].map((li) => li.textContent)).toEqual([
      'Nivel 80 al 114 · Malefíscof',
      'Nivel 115 al 139 · Fraktal',
    ])
    expect(level!.querySelector('.plan-run__k')).toBeNull()
    expect(level!.querySelector('.plan-for')!.getAttribute('aria-label')).toBe(
      'Para Dofus Esmeralda',
    )
    expect(level!.querySelector('button')!.getAttribute('aria-label')).toBe(
      'Marcar «Mazmorra según tu nivel» como hecha',
    )
  })

  it('una mazmorra sin nivel no escribe «Nivel»', () => {
    const noLevel: PlannerData = {
      ...beforeData,
      dungeons: { ...beforeData.dungeons, '7': dun(7, 'Guarida Kwak', null) },
    }
    mount(noLevel)
    card('purpura').click()
    expect(rows()[0]!.querySelector('.plan-run__k')).toBeNull()
  })

  it('el resumen cuenta las mazmorras y la parada nueva', () => {
    mount(beforeData)
    card('esmeralda').click()
    expect(out().querySelector('.plan-sum')!.textContent).toBe(
      '2 misiones y 2 mazmorras en 2 paradas.',
    )
  })

  it('marcarla la guarda, avisa con «Deshacer» y pasa a «Mazmorras hechas»', () => {
    vi.useFakeTimers()
    mount(beforeData)
    card('esmeralda').click()
    markKwak()
    expect(JSON.parse(localStorage.getItem('ta-web:planner')!).dungeons).toEqual(['7'])
    expect(toastEl().textContent).toContain('Mazmorra Kwak hecha')
    expect(toastEl().querySelector('.toast__act')!.textContent).toBe('Deshacer')
    vi.advanceTimersByTime(500)
    expect(rows()).toHaveLength(1)
    expect(out().querySelector('.plan-sum')!.textContent).toBe(
      '2 misiones y 1 mazmorra en 2 paradas.',
    )
    const summaries = [...out().querySelectorAll('.plan-did summary')].map((e) => e.textContent)
    expect(summaries).toEqual(['Mazmorras hechas (1)'])
    // Es una marca del planificador: el progreso de las misiones no se toca.
    expect(readProgress(localStorage).quests).toEqual({})
    toastEl().querySelector<HTMLButtonElement>('.toast__act')!.click()
    expect(JSON.parse(localStorage.getItem('ta-web:planner')!).dungeons).toEqual([])
    expect(rows()).toHaveLength(2)
  })

  it('la de nivel avisa «Mazmorra de tu nivel hecha»', () => {
    vi.useFakeTimers()
    mount(beforeData)
    card('esmeralda').click()
    out().querySelector<HTMLButtonElement>('[data-plan-pre="4-5"]')!.click()
    expect(toastEl().textContent).toContain('Mazmorra de tu nivel hecha')
  })

  it('«Desmarcar» la devuelve a la parada junto a las hechas de misiones', () => {
    vi.useFakeTimers()
    writeProgress(localStorage, markQuest(readProgress(localStorage), 1, true, 1))
    mount(beforeData)
    card('esmeralda').click()
    markKwak()
    vi.advanceTimersByTime(500)
    const summaries = [...out().querySelectorAll('.plan-did summary')].map((e) => e.textContent)
    expect(summaries).toEqual(['Ya hechas de estos Dofus (1)', 'Mazmorras hechas (1)'])
    const undo = out().querySelector<HTMLButtonElement>('[data-plan-pre-undo="7"]')!
    expect(undo.textContent).toBe('Desmarcar')
    expect(undo.getAttribute('aria-label')).toBe('Desmarcar «Mazmorra Kwak»')
    undo.click()
    expect(rows()).toHaveLength(2)
    expect(out().querySelector('[data-plan-pre-undo]')).toBeNull()
  })

  it('con todas hechas la parada desaparece y la ruta vuelve a empezar en la primera zona', () => {
    vi.useFakeTimers()
    mount(beforeData)
    card('esmeralda').click()
    markKwak()
    out().querySelector<HTMLButtonElement>('[data-plan-pre="4-5"]')!.click()
    vi.advanceTimersByTime(500)
    expect(stopEl()).toBeNull()
    expect(out().querySelector('.plan-stop__t')!.textContent).toBe('Parada 1 · Amakna')
    expect(out().querySelector('.plan-sum')!.textContent).toBe('2 misiones en 1 parada.')
    expect(out().querySelector('.plan-did summary')!.textContent).toBe('Mazmorras hechas (2)')
  })

  it('lo hecho se recuerda por personaje al volver', () => {
    localStorage.setItem('ta-web:planner', JSON.stringify({ picks: ['purpura'], dungeons: ['7'] }))
    mount(beforeData)
    expect(stopEl()).toBeNull()
    expect(out().querySelector('.plan-did summary')!.textContent).toBe('Mazmorras hechas (1)')
  })

  it('un personaje de solo ver no puede marcar ni desmarcar', () => {
    localStorage.setItem(
      'ta-web:character',
      JSON.stringify({
        v: 1,
        active: 'c1',
        list: [{ id: 'c1', name: 'Lin', server: null, head: null, readOnly: true }],
      }),
    )
    localStorage.setItem(
      'ta-web:planner:c1',
      JSON.stringify({ picks: ['esmeralda'], dungeons: ['4-5'] }),
    )
    mount(beforeData)
    const button = out().querySelector<HTMLButtonElement>('[data-plan-pre="7"]')!
    expect(button.disabled).toBe(true)
    button.click()
    expect(JSON.parse(localStorage.getItem('ta-web:planner:c1')!).dungeons).toEqual(['4-5'])
    expect(out().querySelector<HTMLButtonElement>('[data-plan-pre-undo]')!.disabled).toBe(true)
  })

  it('si solo quedan mazmorras antes de empezar, la ruta no dice que no falta nada', () => {
    const only: PlannerData = {
      ...beforeData,
      dofus: [{ ...beforeData.dofus[0]!, rows: [] }, beforeData.dofus[1]!],
    }
    mount(only)
    card('esmeralda').click()
    expect(stopEl()).not.toBeNull()
    expect(out().querySelector('.plan-sum')!.textContent).toBe('3 mazmorras en 1 parada.')
  })

  it('la lista de compras numera las paradas contando la de «Antes de empezar»', () => {
    const withNeeds: PlannerData = {
      ...shopData,
      dofus: beforeData.dofus,
      dungeons: beforeData.dungeons,
    }
    window.history.replaceState(null, '', '/planificador?vista=compras')
    mount(withNeeds)
    card('esmeralda').click()
    const first = out().querySelector('.shop-stop .plan-stop__n')!.textContent
    expect(first).toBe('Antes de la parada 2')
  })

  // El personaje lo apunta la cabecera cuando el servidor le dice quién mira: puede llegar
  // después de que el miembro ya haya tocado algo.
  describe('cuando el personaje llega después de tocar algo', () => {
    const arrive = (id: string) =>
      writeCharacters(localStorage, {
        v: 1,
        active: id,
        list: [{ id, name: id, server: null, head: null, readOnly: false }],
      })
    const saved = (key: string) => JSON.parse(localStorage.getItem(`ta-web:planner${key}`)!)
    const save = (key: string, state: Record<string, unknown>) =>
      localStorage.setItem(`ta-web:planner${key}`, JSON.stringify(state))

    it('lo que cambió en esta visita pasa al personaje, sin tocar lo demás que tenía', () => {
      vi.useFakeTimers()
      const before = { picks: ['purpura'], runs: ['viejo@1'], owned: { '12': 1 }, dungeons: [] }
      save('', before)
      save(':c1', { picks: ['purpura'], runs: ['x@1'], owned: { '10': 2 }, dungeons: ['4-5'] })
      mount(beforeData, ['c1'])
      card('esmeralda').click()
      markKwak()
      card('purpura').click()
      arrive('c1')
      vi.advanceTimersByTime(500)

      expect(saved(':c1')).toMatchObject({
        picks: ['esmeralda'],
        runs: ['x@1'],
        owned: { '10': 2 },
        dungeons: ['4-5', '7'],
      })
      expect(rows()).toHaveLength(0)
      expect(card('purpura').getAttribute('aria-pressed')).toBe('false')
      // La clave sin personaje queda como estaba: lo de otras visitas no es de nadie conocido.
      expect(saved('')).toEqual(before)
    })

    it('las cantidades y las mazmorras juntas también, y la clave suelta nueva se quita', () => {
      mount(data, ['c1'])
      card('esmeralda').click()
      card('purpura').click()
      out().querySelector<HTMLButtonElement>('[data-plan-run]')!.click()
      const { runs } = saved('')
      arrive('c1')
      expect(runs).toHaveLength(1)
      expect(saved(':c1')).toMatchObject({ picks: ['esmeralda', 'purpura'], runs })
      expect(localStorage.getItem('ta-web:planner')).toBeNull()
      stop()

      localStorage.clear()
      save(':c1', { picks: ['purpura'], owned: { '10': 4, '12': 1 } })
      mount(shopData, ['c1'])
      card('esmeralda').click()
      document.querySelector<HTMLElement>('[data-plan-view="compras"]')!.click()
      out().querySelector<HTMLButtonElement>('[data-shop-step="1"][data-item="10"]')!.click()
      arrive('c1')
      expect(saved(':c1')).toMatchObject({
        picks: ['purpura', 'esmeralda'],
        owned: { '10': 1, '12': 1 },
      })
    })

    it('lo que se deshizo antes de que llegara no cuenta como cambio', () => {
      save(':c1', { picks: ['esmeralda'], dungeons: ['7'] })
      mount(beforeData, ['c1'])
      card('esmeralda').click()
      markKwak()
      toastEl().querySelector<HTMLButtonElement>('.toast__act')!.click()
      card('esmeralda').click()
      arrive('c1')
      expect(saved(':c1')).toMatchObject({ picks: ['esmeralda'], dungeons: ['7'] })
    })

    it('el Dofus de ?dofus= llega con lo demás, y si se quitó, se quita', () => {
      window.history.replaceState(null, '', '/planificador?dofus=purpura')
      mount(beforeData, ['c1'])
      card('esmeralda').click()
      arrive('c1')
      expect(saved(':c1').picks).toEqual(['purpura', 'esmeralda'])
      stop()

      localStorage.clear()
      save(':c1', { picks: ['purpura'] })
      window.history.replaceState(null, '', '/planificador?dofus=purpura')
      mount(beforeData, ['c1'])
      card('purpura').click()
      arrive('c1')
      expect(card('purpura').getAttribute('aria-pressed')).toBe('false')
      expect(saved(':c1').picks).toEqual([])
    })

    it('un ?dofus= que no es de una guía publicada no pasa al personaje', () => {
      window.history.replaceState(null, '', '/planificador?dofus=inventado')
      mount(beforeData, ['c1'])
      card('esmeralda').click()
      arrive('c1')
      expect(saved(':c1').picks).toEqual(['esmeralda'])
    })

    it('cambiar después de personaje no arrastra nada, tampoco ?dofus= ni «Deshacer»', () => {
      vi.useFakeTimers()
      save(':c2', { picks: ['esmeralda'], dungeons: ['7'] })
      window.history.replaceState(null, '', '/planificador?dofus=purpura')
      mount(beforeData, ['c1', 'c2'])
      markKwak()
      arrive('c1')
      expect(saved(':c1')).toMatchObject({ picks: ['purpura'], dungeons: ['7'] })
      arrive('c2')
      vi.advanceTimersByTime(500)
      expect(card('purpura').getAttribute('aria-pressed')).toBe('false')
      expect(document.querySelector('.toast[data-visible] .toast__act')).toBeNull()
      // Salir y volver a entrar tampoco es una primera llegada.
      writeCharacters(localStorage, null)
      card('purpura').click()
      arrive('c2')
      expect(card('purpura').getAttribute('aria-pressed')).toBe('false')
      expect(saved(':c2')).toEqual({ picks: ['esmeralda'], dungeons: ['7'] })
    })

    it('un personaje que no es de quien abrió la página no recibe nada', () => {
      vi.useFakeTimers()
      window.history.replaceState(null, '', '/planificador?dofus=purpura')
      save(':ajeno', { picks: ['esmeralda'], dungeons: ['4-5'] })
      mount(beforeData, ['c1'])
      markKwak()
      arrive('ajeno')
      vi.advanceTimersByTime(500)
      expect(saved(':ajeno')).toEqual({ picks: ['esmeralda'], dungeons: ['4-5'] })
      expect(card('purpura').getAttribute('aria-pressed')).toBe('false')
      expect(saved('').dungeons).toEqual(['7'])
    })

    describe('«Copiar lo que falta»', () => {
      const clipboard = (value: Record<string, unknown>) =>
        Object.defineProperty(navigator, 'clipboard', { value, configurable: true })
      const copy = () => out().querySelector<HTMLButtonElement>('[data-shop-copy]')!.click()
      /** La lista de Esmeralda, abierta antes de que llegue el personaje, que ya tiene 2 cuerdas. */
      const openShop = (characters: string[]) => {
        save(':c1', { picks: ['esmeralda'], owned: { '10': 2 } })
        window.history.replaceState(null, '', '/planificador?dofus=esmeralda&vista=compras')
        mount(shopData, characters)
      }

      it('espera al personaje: copia su nombre y lo que le falta a él, una sola vez', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined)
        clipboard({ writeText })
        openShop(['c1'])
        copy()
        copy()
        expect(writeText).not.toHaveBeenCalled()
        arrive('c1')
        await vi.waitFor(() => expect(writeText).toHaveBeenCalled())
        expect(writeText.mock.calls).toEqual([['Lista de compras de c1\n3 × Cuerda\nAnillo']])
        await vi.waitFor(() => expect(toastEl().textContent).toContain('Lista copiada'))
      })

      // Safari solo deja escribir en el portapapeles dentro del clic: se le da ya la promesa.
      it('con ClipboardItem, lo pide dentro del clic y el texto llega con el personaje', async () => {
        const items: Record<string, Promise<Blob>>[] = []
        vi.stubGlobal(
          'ClipboardItem',
          class {
            constructor(item: Record<string, Promise<Blob>>) {
              items.push(item)
            }
          },
        )
        const write = vi.fn().mockResolvedValue(undefined)
        clipboard({ write, writeText: vi.fn() })
        try {
          openShop(['c1'])
          copy()
          expect(write).toHaveBeenCalledTimes(1)
          arrive('c1')
          const blob = await items[0]!['text/plain']!
          expect(await blob.text()).toBe('Lista de compras de c1\n3 × Cuerda\nAnillo')
        } finally {
          vi.unstubAllGlobals()
        }
      })

      it('si el personaje no llega, copia a los 4 segundos lo que hay en pantalla', async () => {
        vi.useFakeTimers()
        const writeText = vi.fn().mockResolvedValue(undefined)
        clipboard({ writeText })
        openShop(['c1'])
        copy()
        await vi.advanceTimersByTimeAsync(3900)
        expect(writeText).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(200)
        expect(writeText.mock.calls).toEqual([['Lista de compras\n5 × Cuerda\nAnillo']])
      })

      it('sin personajes en la cuenta, copia al momento', () => {
        const writeText = vi.fn().mockResolvedValue(undefined)
        clipboard({ writeText })
        openShop([])
        copy()
        expect(writeText).toHaveBeenCalledWith('Lista de compras\n5 × Cuerda\nAnillo')
      })
    })

    it('lo de la cuenta se junta con lo de aquí, y cada cambio se envía', async () => {
      vi.useFakeTimers()
      save(':c1', { picks: ['esmeralda'] })
      account = [
        { kind: 'planner', key: 'pick:purpura', at: 5, value: true },
        { kind: 'planner', key: 'dungeon:7', at: 5, value: true },
      ]
      arrive('c1')
      mount(beforeData, ['c1'])
      await vi.advanceTimersByTimeAsync(0)
      expect(card('purpura').getAttribute('aria-pressed')).toBe('true')
      expect(saved(':c1')).toMatchObject({ picks: ['esmeralda', 'purpura'], dungeons: ['7'] })
      expect(saved(':c1').unsent).toEqual([])

      card('purpura').click()
      await vi.advanceTimersByTimeAsync(2000)
      const last = JSON.parse(api.mock.calls.at(-1)![1]!.body as string)
      expect(last).toEqual({
        profile: 'c1',
        entries: [{ kind: 'planner', key: 'pick:purpura', at: expect.any(Number), removed: true }],
      })
    })

    it('el Dofus de ?dofus= que se quitó en otro navegador no vuelve al traer lo de la cuenta', async () => {
      vi.useFakeTimers()
      window.history.replaceState(null, '', '/planificador?dofus=purpura')
      arrive('c1')
      mount(beforeData, ['c1'])
      expect(window.location.search).toBe('')
      await vi.advanceTimersByTimeAsync(0)
      expect(card('purpura').getAttribute('aria-pressed')).toBe('true')

      const at = Date.now() + 1000
      account = [{ kind: 'planner', key: 'pick:purpura', at, removed: true }]
      api.mockClear()
      window.dispatchEvent(new Event('online'))
      await vi.advanceTimersByTimeAsync(5000)
      expect(card('purpura').getAttribute('aria-pressed')).toBe('false')
      expect(api.mock.calls.filter(([, init]) => init?.method === 'POST')).toEqual([])
    })

    it('un cambio no pisa lo que otra pestaña acaba de guardar', () => {
      arrive('c1')
      mount(beforeData, ['c1'])
      save(':c1', { picks: ['purpura'], dungeons: ['7'] })
      card('esmeralda').click()
      expect(saved(':c1')).toMatchObject({ picks: ['purpura', 'esmeralda'], dungeons: ['7'] })
    })

    it('con el planificador abierto en otra pestaña, no pierde lo suyo', () => {
      mount(beforeData, ['c1'])
      card('esmeralda').click()
      markKwak()
      // La otra pestaña ya conoce al personaje y dejó la clave suelta como estaba.
      localStorage.removeItem('ta-web:planner')
      window.dispatchEvent(new StorageEvent('storage', { key: 'ta-web:planner' }))
      expect(card('esmeralda').getAttribute('aria-pressed')).toBe('true')
      arrive('c1')
      expect(saved(':c1')).toMatchObject({ picks: ['esmeralda'], dungeons: ['7'] })
    })
  })
})
