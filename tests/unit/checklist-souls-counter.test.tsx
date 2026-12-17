// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SoulsList, SoulsStrip, SoulsTools } from '@/components/checklist/SoulsParts'
import { startSouls } from '@/components/checklist/souls-ui'
import { soulsView, type SoulsData } from '@/lib/checklists/souls'
import type { Checklist } from '@/payload-types'

// El contador de almas (PREM-6; DESIGN.md, Souls checklist): con Premium, las tarjetas que se
// tienen llevan «−» y «+»; sin él, una cuenta gratis ve una línea con candado y quien dejó de
// ser Premium sigue viendo lo que contó, sin botones. Todo lo pinta souls-ui sobre el mismo HTML.

const bring = (monsterId: number) => ({ kind: 'bring', monsterId, text: 'Lleva 1 alma' })
const data: SoulsData = {
  checklist: {
    id: 9,
    name: 'Almas del Ocre',
    slug: 'lista-ocre',
    description: 'Las almas.',
    kind: 'souls',
    legacy: { prefix: 'cosecha:' },
    updatedAt: '2026-11-14T00:00:00.000Z',
  } as unknown as Checklist,
  stages: [{ objectives: [bring(928)] }, { objectives: [bring(500), bring(501)] }],
  monsters: {
    928: { name: 'Mob Lasponja', levels: [20], boss: true, subAreaId: 1 },
    500: { name: 'Pikopi', levels: [55], archmonster: true, subAreaId: 2 },
    501: { name: 'Arakna Maja', levels: [12], archmonster: true, subAreaId: 1 },
  },
  subareas: {
    1: { name: 'Castillo de Arena', areaName: 'Astrub' },
    2: { name: 'Bosque', areaName: 'Amakna' },
  },
  dungeons: [{ name: 'Castillo de Arena', level: 25, bosses: [928] }],
  siteUrl: 'https://torrentearcano.com',
}
const view = soulsView(data)

const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const $$ = <T extends Element = HTMLElement>(selector: string) => [
  ...document.querySelectorAll<T>(selector),
]
const shownView = () => $(`[data-sl-view="${$('.sl-win').dataset.slShown ?? 'stage'}"]`)
const row = (id: number) => shownView().querySelector<HTMLElement>(`.sl-soul[data-soul="${id}"]`)!
const group = (id: number) => row(id).querySelector<HTMLElement>('[role="group"]')
const step = (id: number, by: 1 | -1) =>
  row(id).querySelector<HTMLButtonElement>(`[data-sl-step="${by}"]`)!
const stored = (id: number) => {
  const progress = JSON.parse(localStorage.getItem('ta-web:progress') ?? '{}')
  return {
    owned: progress.souls?.[id] !== undefined,
    count: progress.soulCounts?.[id] as number | undefined,
  }
}
const progress = (souls: Record<number, number>, counts: Record<number, number> = {}) =>
  localStorage.setItem(
    'ta-web:progress',
    JSON.stringify({
      v: 1,
      quests: {},
      steps: {},
      souls: Object.fromEntries(Object.keys(souls).map((id) => [id, 1])),
      ...(Object.keys(counts).length > 0 && { soulCounts: counts }),
    }),
  )
const signIn = (readOnly = false) =>
  localStorage.setItem(
    'ta-web:character',
    JSON.stringify({
      v: 1,
      active: 'c1',
      list: [{ id: 'c1', name: 'Lin', server: null, head: null, readOnly }],
    }),
  )
const premium = (on = true) => document.documentElement.toggleAttribute('data-premium', on)
const flush = () => Promise.resolve()

let stop: (() => void) | undefined
beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/lista-ocre')
  document.documentElement.setAttribute('data-js', '')
  document.documentElement.removeAttribute('data-premium')
  document.body.innerHTML = renderToStaticMarkup(
    <>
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
  document.documentElement.removeAttribute('data-premium')
  vi.useRealTimers()
})

describe('con Premium', () => {
  beforeEach(() => {
    signIn()
    premium()
  })

  it('la tarjeta que se tiene lleva su grupo, con «−», el número y «+»; la que no, solo la casilla', () => {
    progress({ 928: 1 }, {})
    stop = startSouls(view.island)
    const owned = group(928)!
    expect(owned.getAttribute('aria-label')).toBe('Piedras de Mob Lasponja')
    expect(step(928, -1).getAttribute('aria-label')).toBe('Una piedra menos de Mob Lasponja')
    expect(step(928, 1).getAttribute('aria-label')).toBe('Una piedra más de Mob Lasponja')
    expect(owned.querySelector('output')!.textContent).toBe('1')
    expect(row(928).querySelector('[data-sl-own]')).not.toBeNull()
    $<HTMLElement>('[data-sl-at="2"]').click()
    expect(group(500)).toBeNull()
    expect(row(500).querySelector('[data-sl-step]')).toBeNull()
  })

  it('el grupo va fuera de la etiqueta de la tarjeta: tocarlo no marca la casilla', () => {
    progress({ 928: 1 })
    stop = startSouls(view.island)
    expect(group(928)!.closest('label')).toBeNull()
    expect(row(928).querySelector('label')!.contains(group(928))).toBe(false)
    step(928, 1).click()
    expect(row(928).querySelector<HTMLInputElement>('[data-sl-own]')!.checked).toBe(true)
    expect(stored(928)).toEqual({ owned: true, count: 2 })
  })

  it('«+» y «−» cambian lo guardado y el número', () => {
    progress({ 928: 1 })
    stop = startSouls(view.island)
    step(928, 1).click()
    step(928, 1).click()
    expect(group(928)!.querySelector('output')!.textContent).toBe('3')
    expect(stored(928)).toEqual({ owned: true, count: 3 })
    step(928, -1).click()
    expect(group(928)!.querySelector('output')!.textContent).toBe('2')
    expect(stored(928).count).toBe(2)
    step(928, -1).click()
    // Con una sola, la tarjeta es «la tengo» y no guarda número.
    expect(stored(928)).toEqual({ owned: true, count: undefined })
  })

  it('el botón que se pulsa sigue siendo el mismo: el foco no se pierde al contar', () => {
    progress({ 928: 1 })
    stop = startSouls(view.island)
    const plus = step(928, 1)
    plus.focus()
    plus.click()
    expect(step(928, 1)).toBe(plus)
    expect(document.activeElement).toBe(plus)
  })

  it('«−» con una la desmarca como la casilla: sin grupo y el foco pasa a la casilla', () => {
    progress({ 928: 1 })
    stop = startSouls(view.island)
    step(928, -1).focus()
    step(928, -1).click()
    expect(stored(928)).toEqual({ owned: false, count: undefined })
    expect(row(928).querySelector<HTMLInputElement>('[data-sl-own]')!.checked).toBe(false)
    expect(row(928).hasAttribute('data-owned')).toBe(false)
    expect(group(928)).toBeNull()
    expect(row(928).getAttribute('data-just')).toBe('off')
    expect(document.activeElement).toBe(row(928).querySelector('[data-sl-own]'))
  })

  it('«+» se para en 999', () => {
    progress({ 928: 1 }, { 928: 999 })
    stop = startSouls(view.island)
    expect(step(928, 1).getAttribute('aria-disabled')).toBe('true')
    step(928, 1).click()
    expect(stored(928).count).toBe(999)
    expect(group(928)!.querySelector('output')!.textContent).toBe('999')
  })

  it('marcar con la casilla una tarjeta sin tener le pone una y estrena el grupo', () => {
    stop = startSouls(view.island)
    expect(group(928)).toBeNull()
    const box = row(928).querySelector<HTMLInputElement>('[data-sl-own]')!
    box.checked = true
    box.dispatchEvent(new Event('change', { bubbles: true }))
    expect(group(928)!.querySelector('output')!.textContent).toBe('1')
    expect(stored(928)).toEqual({ owned: true, count: undefined })
  })

  it('las dos vistas llevan su grupo y los dos se ponen al día', () => {
    progress({ 928: 1 })
    stop = startSouls(view.island)
    step(928, 1).click()
    const groups = $$(`.sl-soul[data-soul="928"] [role="group"] output`)
    expect(groups.map((out) => out.textContent)).toEqual(['2', '2'])
  })

  it('un personaje de solo ver no cuenta: sin grupo y sin guardar', () => {
    signIn(true)
    progress({ 928: 1 }, { 928: 3 })
    stop = startSouls(view.island)
    expect(group(928)).toBeNull()
    expect(row(928).querySelector('[data-sl-step]')).toBeNull()
    // Lo que contó se sigue viendo, sin botones.
    expect(row(928).querySelector('[aria-label="3 piedras"]')!.textContent).toBe('×3')
  })

  it('cambiar de personaje al de solo ver quita los botones sin recargar', () => {
    progress({ 928: 1 }, { 928: 3 })
    stop = startSouls(view.island)
    expect(group(928)).not.toBeNull()
    signIn(true)
    window.dispatchEvent(new StorageEvent('storage', { key: 'ta-web:character' }))
    expect(group(928)).toBeNull()
    expect(row(928).querySelector('[aria-label="3 piedras"]')).not.toBeNull()
  })

  it('al llegar Premium tarde (data-premium después de /api/me) aparece el contador', async () => {
    premium(false)
    progress({ 928: 1 })
    stop = startSouls(view.island)
    expect(group(928)).toBeNull()
    premium(true)
    await flush()
    expect(group(928)).not.toBeNull()
    premium(false)
    await flush()
    expect(group(928)).toBeNull()
  })

  it('sin la línea del candado', () => {
    progress({ 928: 1 })
    stop = startSouls(view.island)
    expect($$('[data-sl-lock]')).toHaveLength(0)
  })
})

describe('Premium terminado', () => {
  it('lo que contó se ve («×3», «3 piedras»), sin «−» ni «+» y sin línea de candado', () => {
    signIn()
    progress({ 928: 1, 500: 1 }, { 928: 3 })
    stop = startSouls(view.island)
    const count = row(928).querySelector<HTMLElement>('[aria-label="3 piedras"]')!
    expect(count.textContent).toBe('×3')
    expect(row(928).querySelector('[data-sl-step]')).toBeNull()
    expect(group(928)).toBeNull()
    expect($$('[data-sl-lock]')).toHaveLength(0)
    // Con una sola no hay nada que contar.
    $<HTMLElement>('[data-sl-at="2"]').click()
    expect(row(500).querySelector('[aria-label$="piedras"]')).toBeNull()
  })

  it('la casilla sigue marcando como siempre', () => {
    signIn()
    progress({ 928: 1 }, { 928: 3 })
    stop = startSouls(view.island)
    const box = row(928).querySelector<HTMLInputElement>('[data-sl-own]')!
    box.checked = false
    box.dispatchEvent(new Event('change', { bubbles: true }))
    expect(stored(928).owned).toBe(false)
    expect(row(928).querySelector('[aria-label$="piedras"]')).toBeNull()
  })
})

describe('cuenta gratis y sin cuenta', () => {
  it('con cuenta gratis, una línea con candado y «Ver Premium» a /premium, una sola vez', () => {
    signIn()
    progress({ 928: 1 })
    stop = startSouls(view.island)
    const lines = $$('[data-sl-lock]')
    expect(lines).toHaveLength(1)
    expect(lines[0].textContent).toBe(
      'Lleva la cuenta de cuántas almas tienes de cada una. Ver Premium',
    )
    const link = lines[0].querySelector('a')!
    expect(link.getAttribute('href')).toBe('/premium')
    expect(link.textContent).toBe('Ver Premium')
    expect(lines[0].querySelector('svg')).not.toBeNull()
    expect(lines[0].previousElementSibling).toBe($('.sl-tools'))
    expect(row(928).querySelector('[data-sl-step]')).toBeNull()
  })

  it('la línea se va cuando llega Premium', async () => {
    signIn()
    stop = startSouls(view.island)
    expect($$('[data-sl-lock]')).toHaveLength(1)
    premium()
    await flush()
    expect($$('[data-sl-lock]')).toHaveLength(0)
  })

  it('sin cuenta, todo igual que siempre: ni línea, ni grupo, ni número', () => {
    progress({ 928: 1 })
    stop = startSouls(view.island)
    expect($$('[data-sl-lock]')).toHaveLength(0)
    expect($$('[data-sl-cnt]')).toHaveLength(0)
    expect(row(928).querySelector<HTMLInputElement>('[data-sl-own]')!.checked).toBe(true)
  })

  it('al parar la isla, el observador de data-premium se va y no repinta', async () => {
    signIn()
    premium()
    progress({ 928: 1 })
    const done = startSouls(view.island)
    expect(group(928)).not.toBeNull()
    done()
    stop = undefined
    premium(false)
    await flush()
    expect(group(928)).not.toBeNull()
  })
})
