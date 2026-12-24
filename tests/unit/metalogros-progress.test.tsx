// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MetalogrosIndex } from '@/components/achievement/MetalogrosIndex'
import type { IndexAchievement, IndexView, IndexZone } from '@/lib/achievements/metalogros'
import { CHARACTER_KEY, PICK_CHARACTER_EVENT } from '@/lib/checklists/progress/character'
import { PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'

// Los logros completos de un personaje en /metalogros (Premium, DESIGN.md, Metalogros index
// components), sobre el marcado real del servidor. La isla solo se baja con sesión Premium.

const achievement = (name: string, extra: Partial<IndexAchievement> = {}): IndexAchievement => ({
  name,
  meta: '2 misiones',
  off: false,
  href: `/${name.toLowerCase().replaceAll(' ', '-')}`,
  ...extra,
})
const zone = (
  name: string,
  achievements: IndexAchievement[],
  extra: Partial<IndexZone> = {},
): IndexZone => ({
  name,
  anchor: name.toLowerCase(),
  aliases: [],
  preparing: false,
  off: false,
  count: '',
  counts: `${achievements.length} logros`,
  quests: 0,
  achievements,
  guides: [],
  guidesFolded: false,
  ...extra,
})

const zones = [
  zone('Astrub', [achievement('Uno', { rows: '1 2' }), achievement('Dos', { rows: '3,4' })]),
  zone('Vulkania', [
    achievement('Trofeo', { rows: '5' }),
    achievement('Vivo', { rows: '6 7', more: true }),
    achievement('Nivel'),
  ]),
  zone('Frigost', [
    achievement('Listo', { rows: '8' }),
    { name: 'Pronto', meta: '', off: true } as IndexAchievement,
  ]),
  zone('Alineamiento', [achievement('Objeto')]),
  zone('Templos', [], { guides: [{ name: 'Guía', href: '/guia' }] }),
]

function render(list: IndexZone[]) {
  const view: IndexView = {
    stats: '',
    sections: [{ key: 'zones', title: 'Zonas', description: '', zones: list }],
    search: { z: [], a: [], q: [] },
  }
  document.body.innerHTML = renderToStaticMarkup(<MetalogrosIndex view={view} />)
}

const done = (...ids: number[]) =>
  localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({
      ...readProgress(localStorage),
      quests: Object.fromEntries(ids.map((id) => [id, { o: 'done', at: 1 }])),
    }),
  )
const character = (id: string, name: string) => ({
  id,
  name,
  server: 'Tal Kasha',
  head: null,
  readOnly: false,
})
const characters = (active: string, ...list: ReturnType<typeof character>[]) =>
  localStorage.setItem(CHARACTER_KEY, JSON.stringify({ v: 1, active, list }))
const changed = (key: string) => window.dispatchEvent(new StorageEvent('storage', { key }))

/** Como en la web: la arranca la isla de Premium, que la baja solo si la página la lleva. */
async function start() {
  vi.resetModules()
  const island = await import('@/components/game/quest-done-island')
  island.startQuestDone()
  await vi.waitFor(() => expect($('.mt-sum')).not.toBeNull())
}

/** El selector de personaje llega aparte, después de la cuenta (character-chip.ts). */
const switcher = () =>
  vi.waitFor(() => expect(document.querySelectorAll('.ck-chip')).toHaveLength(1))

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const text = (selector: string) => $(selector)?.textContent ?? null
const tile = (anchor: string) => `.vd-tile[data-zone="${anchor}"]`
const row = (anchor: string, n: number) => `#${anchor} .alist > li:nth-child(${n})`

// Cada prueba arranca su propia isla, que mira el documento hasta que se cierra la pestaña: al
// acabar se apaga, para que no despierte con la página de la siguiente.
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
  render(zones)
})
afterEach(() => {
  for (const observer of observers.splice(0)) observer.disconnect()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('lo que sale del servidor', () => {
  it('sin Premium, una línea con lo que da y «Ver Premium», y nada de ningún miembro', () => {
    expect(text('.mt-lock')).toBe(
      'Con Premium, aquí ves qué logros ya completó cada personaje. Ver Premium',
    )
    expect($('.mt-lock a')!.getAttribute('href')).toBe('/premium')
    expect($('.mt-who')!.childElementCount).toBe(0)
    expect($('.mt-tile, .mt-row, .mt-ck, .mt-note')).toBeNull()
  })
})

describe('los logros de un personaje', () => {
  it('arriba, cuántos completó de los que se pueden contar', async () => {
    done(1, 2, 4)
    await start()
    // Cuentan Uno, Dos, Trofeo y Listo.
    expect(text('.mt-sum__t')).toBe('2 de 4 logros de misiones')
    expect(text('.mt-sum__p')).toBe('50 %')
    expect($('.mt-sum .mt-bar')!.style.getPropertyValue('--ratio')).toBe('0.5')
  })

  it('la ficha: «Completo» solo si cuentan todos sus logros; si no, los hechos y su barra', async () => {
    done(1, 2, 4, 5)
    await start()
    expect(text(`${tile('astrub')} .mt-tile`)).toBe('Completo')
    expect($(`${tile('astrub')} .mt-ck`)).not.toBeNull()
    // Trofeo hecho, pero los otros dos de Vulkania no se pueden contar.
    expect(text(`${tile('vulkania')} .mt-tile`)).toBe('1 de 1 logros completos')
    expect($(`${tile('vulkania')} .mt-ck`)).toBeNull()
    expect($(`${tile('vulkania')} .mt-bar`)!.style.getPropertyValue('--ratio')).toBe('1')
    // Sin ninguno hecho, la ficha de siempre.
    expect($(`${tile('frigost')} .mt-tile`)).toBeNull()
    expect($(`${tile('alineamiento')} .mt-tile`)).toBeNull()
  })

  it('la fila: la marca si está completo; si no, cuántas misiones lleva', async () => {
    done(1, 4, 6, 7)
    await start()
    expect(text(`${row('astrub', 1)} .mt-row`)).toBe('1 de 2 misiones hechas')
    expect(text(`${row('astrub', 2)} .mt-ck`)).toBe('Completo')
    // Pide algo más que misiones: con todas hechas tampoco se sabe que esté completo.
    expect(text(`${row('vulkania', 2)} .mt-row`)).toBe('2 de 2 misiones hechas')
    expect($(`${row('vulkania', 2)} .mt-ck`)).toBeNull()
    expect($(`${row('vulkania', 1)} :is(.mt-row, .mt-ck)`)).toBeNull()
  })

  it('el panel dice cuántos lleva y por qué los demás no cuentan', async () => {
    done(5)
    await start()
    expect(text('#astrub .mt-zone .mt-sum__t')).toBe('0 de 2 logros')
    expect($('#astrub .mt-note')).toBeNull()
    expect(text('#vulkania .mt-zone .mt-sum__t')).toBe('1 de 1 logros de misiones')
    expect(text('#vulkania .mt-note')).toBe(
      'Los demás no cuentan: piden algo más que misiones, como un nivel, un objeto u otro logro.',
    )
    expect(text('#frigost .mt-note')).toBe('Los que están en preparación no cuentan todavía.')
    expect($('#alineamiento .mt-zone')).toBeNull()
    expect(text('#alineamiento .mt-note')).toBe(
      'Aquí no se pueden contar: piden algo más que misiones, como un nivel o un objeto.',
    )
    expect($('#templos :is(.mt-zone, .mt-note)')).toBeNull()
  })

  it('otro progreso repinta también el panel abierto, sin repetir marcas', async () => {
    done(1)
    await start()
    // Como lo abre MetalogrosIsland: una copia de la lista de la zona.
    const panel = document.createElement('div')
    panel.id = 'zona-panel'
    panel.innerHTML = $('#astrub')!.innerHTML
    $('.vd-grid')!.append(panel)
    const open = '#zona-panel .alist > li:nth-child(1)'
    expect(text(`${open} .mt-row`)).toBe('1 de 2 misiones hechas')
    done(1, 2)
    changed(PROGRESS_KEY)
    expect(text(`${open} .mt-ck`)).toBe('Completo')
    expect(document.querySelectorAll(`${open} :is(.mt-row, .mt-ck)`)).toHaveLength(1)
    expect(document.querySelectorAll('#zona-panel .mt-zone')).toHaveLength(1)
    // La marca que no cambia sigue siendo la misma: no vuelve a entrar.
    const mark = $(`${open} .mt-ck`)
    changed(PROGRESS_KEY)
    expect($(`${open} .mt-ck`)).toBe(mark)
    done()
    changed(PROGRESS_KEY)
    expect($(`${open} :is(.mt-row, .mt-ck)`)).toBeNull()
    expect($(`${tile('astrub')} .mt-tile`)).toBeNull()
  })
})

describe('«Progreso de»', () => {
  it('con dos personajes sale el selector del sitio, antes de la cuenta, y pide el cambio', async () => {
    characters('lin', character('lin', 'Lin'), character('kiwi', 'Kiwi'))
    await start()
    await switcher()
    expect(text('.mt-who .ck-who__l')).toBe('Progreso de')
    expect(text('.mt-who .ck-chip__n')).toBe('Lin')
    const [pick, sum] = $('.mt-who')!.children
    expect(pick!.querySelector('.ck-who')).not.toBeNull()
    expect(sum!.classList.contains('mt-sum')).toBe(true)

    const picked: string[] = []
    const onPick = (event: Event) => {
      event.preventDefault()
      picked.push((event as CustomEvent<{ id: string }>).detail.id)
    }
    window.addEventListener(PICK_CHARACTER_EVENT, onPick)
    $('[data-character="kiwi"]')!.click()
    window.removeEventListener(PICK_CHARACTER_EVENT, onPick)
    expect(picked).toEqual(['kiwi'])
    characters('kiwi', character('lin', 'Lin'), character('kiwi', 'Kiwi'))
    changed(CHARACTER_KEY)
    expect(text('.mt-who .ck-chip__n')).toBe('Kiwi')
  })

  it('con uno solo no hay nada que elegir: queda la cuenta', async () => {
    characters('lin', character('lin', 'Lin'))
    await start()
    expect($('.ck-who')).toBeNull()
    expect(text('.mt-sum__t')).toBe('0 de 4 logros de misiones')
  })
})

it('al salir de la página se apaga y al volver arranca con la nueva', async () => {
  characters('lin', character('lin', 'Lin'), character('kiwi', 'Kiwi'))
  await start()
  document.body.replaceChildren()
  await vi.waitFor(() => expect($('.mt-sum')).toBeNull())
  done(8)
  const next = document.createElement('div')
  render(zones)
  next.append(...document.body.childNodes)
  document.body.append(next)
  await vi.waitFor(() => expect(text('.mt-sum__t')).toBe('1 de 4 logros de misiones'))
  await switcher()
})
