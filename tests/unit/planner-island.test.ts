// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startPlanner } from '@/components/planner/planner-island'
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
  ...extra,
})

const data: PlannerData = {
  dofus: [
    { slug: 'esmeralda', name: 'Dofus Esmeralda', egg: null, rows: [[1], [2, 3]] },
    { slug: 'purpura', name: 'Dofus Púrpura', egg: null, rows: [[4], [5]] },
  ],
  quests: {
    '1': quest(1),
    '2': quest(2, { dungeons: [9] }),
    '3': quest(3),
    '4': quest(4, { dungeons: [9], zone: 'Astrub' }),
    '5': quest(5, { slug: null, zone: null, npc: null, x: null, y: null, prereqs: [6] }),
    '6': quest(6),
  },
  dungeons: { '9': { id: 9, name: 'Mazmorra del Bwork', boss: null } },
}

let root: HTMLElement
let stop: () => void

const mount = () => {
  document.body.innerHTML = `<main data-plan-root>
    <p data-plan-who hidden></p>
    <ul data-plan-grid>
      ${data.dofus
        .map(
          (d) =>
            `<li><button type="button" data-pick="${d.slug}" aria-pressed="false"><span data-plan-note></span></button></li>`,
        )
        .join('')}
    </ul>
    <div data-plan-out></div>
  </main>`
  root = document.querySelector('main')!
  stop = startPlanner(root, data)
}

const out = () => root.querySelector('[data-plan-out]')!
const card = (slug: string) => root.querySelector<HTMLButtonElement>(`[data-pick="${slug}"]`)!
const note = (slug: string) => card(slug).querySelector('[data-plan-note]')!.textContent

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/planificador')
})
afterEach(() => {
  stop?.()
  document.body.innerHTML = ''
  vi.useRealTimers()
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
    const toast = document.querySelector('.qd-toast')!
    expect(toast.textContent).toContain('«Misión 1» hecha')
    vi.advanceTimersByTime(500)
    expect(out().querySelectorAll('.plan-row')).toHaveLength(1)
    expect(note('esmeralda')).toBe('Te faltan 1 de 2')
    expect(out().querySelector('.plan-did summary')!.textContent).toBe(
      'Ya hechas de estos Dofus (1)',
    )
    toast.querySelector<HTMLButtonElement>('.qd-toast__act')!.click()
    expect(readProgress(localStorage).quests['1']).toBeUndefined()
    expect(out().querySelectorAll('.plan-row')).toHaveLength(2)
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
