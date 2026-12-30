// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'

import { achievement, indexMarkup, pending, zone } from './metalogros-fixture'

// «Ocultar los hechos» en /metalogros (docs/agents/design/achievements-dofus.md, Hide what is done),
// sobre el marcado real del servidor y con las islas que bajan con sesión Premium.

const city = (quests: number[]) => ({
  meta: `Misiones ${quests[0]} a ${quests.at(-1)}`,
  quests: quests.map((id) => ({ number: id, title: `Misión ${id}`, mark: String(id) })),
})
const rank = (name: string, bonta: number[], brakmar: number[], order?: true) =>
  achievement(name, {
    rows: `|${bonta.join(' ')}|${brakmar.join(' ')}`,
    cities: [
      { city: 'bonta', ...city(bonta) },
      { city: 'brakmar', ...city(brakmar) },
    ],
    ...(order && { order }),
  })
const zones = [
  zone('Astrub', [
    achievement('Uno', { rows: '1', levels: [10, 20] }),
    achievement('Dos', { rows: '2', levels: [10, 20] }),
    achievement('Tres', { rows: '3', levels: [60, 80] }),
  ]),
  zone('Frigost', [achievement('Listo', { rows: '8', levels: [60, 80] }), pending('Pronto')], {
    anchor: 'isla-de-frigost',
  }),
  zone('Vulkania', [
    achievement('Trofeo', { rows: '5' }),
    achievement('Vivo', { rows: '6 7', more: true }),
  ]),
  zone(
    'Alineamiento',
    [
      rank('En guardia', [101, 102], [201, 202]),
      rank('Soldado', [103, 104], [203, 204]),
      rank('Orden de Jiva', [105], [205], true),
    ],
    { cities: true },
  ),
  zone('Templos', [], { guides: [{ name: 'Guía', href: '/guia' }] }),
]

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const done = (...ids: number[]) =>
  localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({
      ...readProgress(localStorage),
      quests: Object.fromEntries(ids.map((id) => [id, { o: 'done', at: 1 }])),
    }),
  )
const root = () => $('.wm')!
const toggle = () => $<HTMLButtonElement>('.hd')
const seen = (selector: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)]
    .filter((it) => !it.closest('[data-gone]') && !it.closest('[hidden]'))
    .map((it) => it.querySelector('b')!.textContent)
const rows = () => seen('.wm-row')
const goals = (anchor: string) => seen(`#${anchor} .wm-goal`)

const observers: MutationObserver[] = []
const RealObserver = MutationObserver
async function start() {
  vi.resetModules()
  const island = await import('@/components/game/quest-done-island')
  island.startQuestDone()
  await vi.waitFor(() => expect($('.hd')).not.toBeNull())
}
const open = async (anchor: string) => {
  if (anchor) root().dataset.open = anchor
  else delete root().dataset.open
  await new Promise((resolve) => setTimeout(resolve))
}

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
  document.body.innerHTML = indexMarkup(zones)
})
afterEach(() => {
  for (const observer of observers.splice(0)) observer.disconnect()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('la lista de zonas', () => {
  it('apagado se ve todo; encendido se van las terminadas, y su personaje se atenúa', async () => {
    done(1, 8)
    await start()
    expect(toggle()!.getAttribute('role')).toBe('switch')
    expect(toggle()!.getAttribute('aria-checked')).toBe('false')
    expect(toggle()!.textContent).toBe('Ocultar los hechos')
    expect(toggle()!.parentElement!.className).toBe('wm__find')
    expect(rows()).toHaveLength(5)

    toggle()!.click()
    expect(toggle()!.getAttribute('aria-checked')).toBe('true')
    expect(rows()).toEqual(['Astrub', 'Vulkania', 'Alineamiento', 'Templos'])
    expect($('.wm-pin[data-zone="isla-de-frigost"]')!.hasAttribute('data-gone')).toBe(true)
    expect($('.wm-pin[data-zone="astrub"]')!.hasAttribute('data-gone')).toBe(false)
    expect($('.wm-row[data-zone="astrub"] .mt-row')!.textContent).toBe('Faltan 2 de 3 logros')

    toggle()!.click()
    expect(rows()).toHaveLength(5)
    expect($('.wm-row[data-zone="astrub"] .mt-row')!.textContent).toBe('1 de 3 completos')
    expect(document.querySelector('[data-gone]')).toBeNull()
  })

  it('una con algo que marcar no se va, aunque lo que cuenta esté', async () => {
    done(5)
    await start()
    toggle()!.click()
    expect(rows()).toContain('Vulkania')
    expect(goals('vulkania')).toEqual(['Vivo'])
  })

  it('con un nivel, se va la que ya no tiene nada en él; un grupo sin ninguna, entero', async () => {
    done(3, 8)
    await start()
    $<HTMLInputElement>('.wm__find [value="51-100"]')!.checked = true
    toggle()!.click()
    expect(rows()).not.toContain('Astrub')
    // Lo que esconde el nivel lo pone metalogros-find.ts.
    for (const row of document.querySelectorAll('.wm__lists li')) {
      ;(row as HTMLElement).hidden = !/Astrub|Frigost/.test(row.textContent!)
    }
    await vi.waitFor(() => expect($('.wm-list')!.hasAttribute('data-gone')).toBe(true))
  })

  it('se recuerda en este navegador', async () => {
    done(8)
    await start()
    toggle()!.click()
    expect(localStorage.getItem('ta-web:ocultar-hechos')).toBe('1')
    toggle()!.click()
    expect(localStorage.getItem('ta-web:ocultar-hechos')).toBeNull()

    localStorage.setItem('ta-web:ocultar-hechos', '1')
    document.body.innerHTML = indexMarkup(zones)
    await start()
    expect(toggle()!.getAttribute('aria-checked')).toBe('true')
    expect(rows()).not.toContain('Frigost')
  })
})

describe('dentro de una zona', () => {
  it('va sobre sus logros y quita los hechos; con todos, lo dice', async () => {
    done(1)
    await start()
    await open('astrub')
    expect(toggle()!.nextElementSibling!.className).toBe('wm-goals')
    toggle()!.click()
    expect(goals('astrub')).toEqual(['Dos', 'Tres'])
    expect($('.hd-none')).toBeNull()

    // Marcar uno se lo lleva, y el foco pasa al interruptor.
    for (const name of ['Dos', 'Tres']) {
      const circle = $<HTMLElement>(`#astrub .mt-do[aria-label*="${name}"]`)!
      circle.focus()
      circle.click()
      await vi.waitFor(() => expect(goals('astrub')).not.toContain(name))
      expect(document.activeElement).toBe(toggle())
    }
    expect($('#astrub .hd-none')!.textContent).toBe('Todo lo de aquí está hecho.')
    await open('')
    expect($('.hd-none')).toBeNull()
    expect(toggle()!.parentElement!.className).toBe('wm__find')
  })

  it('donde no hay nada que marcar no sale', async () => {
    done(8)
    await start()
    await open('templos')
    expect(toggle()).toBeNull()
  })

  it('en Alineamiento, bajo las ciudades: los rangos y las misiones de la elegida', async () => {
    done(101, 102, 103, 105)
    await start()
    await open('alineamiento')
    expect(toggle()!.previousElementSibling!.className).toBe('wm-cities')
    toggle()!.click()
    expect(goals('alineamiento')).toEqual(['Soldado'])
    expect($('.wm-orders')!.hasAttribute('data-gone')).toBe(true)
    const soldier = [...document.querySelectorAll<HTMLDetailsElement>('.wm-goal--city details')][1]!
    // El desplegado era el que se fue.
    expect(soldier.open).toBe(true)
    const left = [...soldier.querySelectorAll('[data-of="bonta"] li')].filter(
      (li) => !li.hasAttribute('data-gone'),
    )
    expect(left.map((li) => li.getAttribute('value'))).toEqual(['104'])

    const other = $<HTMLInputElement>('.wm-cities [value="brakmar"]')!
    other.checked = true
    other.dispatchEvent(new Event('change', { bubbles: true }))
    expect(goals('alineamiento')).toEqual(['En guardia', 'Soldado', 'Orden de Jiva'])
  })
})
