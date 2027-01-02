// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  CHARACTER_KEY,
  PICK_CHARACTER_EVENT,
  type Character,
} from '@/lib/checklists/progress/character'
import { PROGRESS_KEY, readProgress } from '@/lib/checklists/progress/store'

import { achievement, indexMarkup, pending, zone } from './metalogros-fixture'

// Lo que completó cada personaje en /metalogros (Premium, DESIGN.md, Metalogros index components),
// sobre el marcado real del servidor. La isla solo se baja con sesión Premium.

const zones = [
  zone('Astrub', [achievement('Uno', { rows: '1 2' }), achievement('Dos', { rows: '3,4' })]),
  zone('Vulkania', [
    achievement('Trofeo', { rows: '5' }),
    achievement('Vivo', { rows: '6 7', more: true }),
    achievement('Nivel'),
  ]),
  zone('Frigost', [achievement('Listo', { rows: '8' }), pending('Pronto')]),
  zone('Alineamiento', [achievement('Objeto')]),
  zone('Templos', [], { guides: [{ name: 'Guía', href: '/guia' }] }),
]

const render = () => (document.body.innerHTML = indexMarkup(zones))
const done = (...ids: number[]) =>
  localStorage.setItem(
    PROGRESS_KEY,
    JSON.stringify({
      ...readProgress(localStorage),
      quests: Object.fromEntries(ids.map((id) => [id, { o: 'done', at: 1 }])),
    }),
  )
const character = (id: string, name: string, server = 'Tal Kasha'): Character => ({
  id,
  name,
  server,
  head: null,
  readOnly: false,
})
const characters = (active: string, ...list: Character[]) =>
  localStorage.setItem(CHARACTER_KEY, JSON.stringify({ v: 1, active, list }))
const changed = (key: string) => window.dispatchEvent(new StorageEvent('storage', { key }))
const LIN = character('lin', 'Lin')
const KIWI = character('kiwi', 'Kiwi')

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const text = (selector: string) => $(selector)?.textContent ?? null
const row = (anchor: string) => `.wm-row[data-zone="${anchor}"]`
const goal = (anchor: string, n: number) => `#${anchor} .wm-goal:nth-child(${n})`
const root = () => $('.wm')!
const button = () => $<HTMLButtonElement>('.play-now')
/** El círculo que marca un logro entero, y si lo está. */
const circle = (anchor: string, n: number) => $<HTMLButtonElement>(`${goal(anchor, n)} > .mt-do`)
const pressed = (anchor: string, n: number) => circle(anchor, n)?.getAttribute('aria-pressed')
const stored = () => Object.keys(readProgress(localStorage).quests).map(Number)
const toast = () => $('.toast[data-visible]')

/** Como en la web: la arranca la isla de Premium, que la baja solo si la página la lleva. */
async function start() {
  vi.resetModules()
  const island = await import('@/components/game/quest-done-island')
  island.startQuestDone()
  await vi.waitFor(() => expect($('.mt-zone')).not.toBeNull())
}
/** Lo que hace metalogros-zones.ts al abrir una zona. */
async function open(anchor: string) {
  if (anchor) root().dataset.open = anchor
  else delete root().dataset.open
  await vi.waitFor(() => expect(button()?.closest('.wm-zone')?.id ?? '').toBe(anchor))
}

// Cada prueba arranca su propia isla, que mira el documento hasta que se cierra la pestaña: al
// acabar se apaga, para que no despierte con la página de la siguiente.
const observers: MutationObserver[] = []
const RealObserver = MutationObserver
/** Lo que la cuenta dice de los demás, y qué misiones se le pidieron. */
let team: Record<string, number[]> = {}
let asked: number[][] = []
/** Lo que se guardó para los demás. */
let sent: { profile: string; keys: string[] }[] = []
/** Lo último que se guardó para los demás, tal cual, y lo que tenían a medias. */
let values: unknown[] = []
let kept: Record<string, Record<string, unknown>> = {}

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
  team = {}
  asked = []
  sent = []
  values = []
  kept = {}
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as {
        profile: string
        entries: { key: string; value?: unknown }[]
      }
      values = body.entries.map(({ value }) => value)
      sent.push({ profile: body.profile, keys: body.entries.map(({ key }) => key) })
      return Response.json({ now: Date.now() })
    }
    const ids = new URL(url, location.href).searchParams.get('q')!.split(',').map(Number)
    asked.push(ids)
    const profiles = Object.entries(team).map(([id, all]) => ({
      id,
      done: all.filter((quest) => ids.includes(quest)),
      ...(kept[id] && { kept: kept[id] }),
    }))
    return Response.json({ profiles })
  })
  localStorage.clear()
  render()
})
afterEach(() => {
  for (const observer of observers.splice(0)) observer.disconnect()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('los logros de un personaje', () => {
  it('la zona: completa solo con todos los que cuentan; si no, cuántos lleva', async () => {
    done(1, 2, 4, 6)
    await start()
    expect(text(`${row('astrub')} .mt-row`)).toBe('Completa')
    expect($(row('astrub'))!.hasAttribute('data-full')).toBe(true)
    expect($('.wm-pin[data-zone="astrub"]')!.hasAttribute('data-full')).toBe(true)
    // Sin ninguno completo, la zona de siempre.
    for (const zone of ['vulkania', 'frigost', 'alineamiento']) {
      expect($(`${row(zone)} .mt-row`)).toBeNull()
      expect($(row(zone))!.hasAttribute('data-full')).toBe(false)
    }
  })

  it('dentro, su barra y por qué los demás no cuentan', async () => {
    done(1, 2)
    characters('lin', LIN, KIWI)
    await start()
    expect(text('#astrub .mt-zone b')).toBe('Lin lleva 1 de 2')
    expect($('#astrub .mt-zone')!.style.getPropertyValue('--ratio')).toBe('0.5')
    expect($('#astrub .mt-note')).toBeNull()
    expect(text('#vulkania .mt-zone b')).toBe('Lin no ha empezado')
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

  it('el logro: la marca si está completo; si no, cuántas misiones lleva', async () => {
    done(1, 4, 6, 7)
    await start()
    expect(text(`${goal('astrub', 1)} .mt-goal`)).toBe('1 de 2 misiones hechas')
    expect(pressed('astrub', 1)).toBe('false')
    expect(pressed('astrub', 2)).toBe('true')
    expect($(goal('astrub', 2))!.hasAttribute('data-done')).toBe(true)
    // Pide algo más que misiones: con todas hechas tampoco se sabe que esté completo.
    expect(text(`${goal('vulkania', 2)} .mt-goal`)).toBe('2 de 2 misiones hechas')
    expect(pressed('vulkania', 2)).toBe('true')
    expect($(goal('vulkania', 2))!.hasAttribute('data-done')).toBe(false)
    expect(pressed('vulkania', 1)).toBe('false')
    expect($(`${goal('vulkania', 1)} .mt-goal`)).toBeNull()
    // Sin misiones que marcar, o en preparación, no hay círculo.
    expect(circle('vulkania', 3)).toBeNull()
    expect(circle('frigost', 2)).toBeNull()
  })

  it('otro progreso repinta sin repetir marcas, y la que no cambia no vuelve a entrar', async () => {
    done(1)
    await start()
    done(1, 2)
    changed(PROGRESS_KEY)
    const mark = circle('astrub', 1)
    expect(pressed('astrub', 1)).toBe('true')
    expect(text(`${goal('astrub', 1)} .mt-goal`)).toBe('')
    changed(PROGRESS_KEY)
    expect(circle('astrub', 1)).toBe(mark)
    done()
    changed(PROGRESS_KEY)
    expect(pressed('astrub', 1)).toBe('false')
    expect(text(`${row('astrub')} .mt-row`)).toBe('')
  })
})

describe('marcar un logro entero', () => {
  it('marca lo que falta y se cuenta al momento; «Deshacer» deja lo que había', async () => {
    done(1)
    await start()
    expect(circle('astrub', 1)!.getAttribute('aria-label')).toBe(
      'Marcar todas las misiones de «Uno»',
    )
    circle('astrub', 1)!.click()
    expect(stored()).toEqual([1, 2])
    expect(pressed('astrub', 1)).toBe('true')
    expect(circle('astrub', 1)!.getAttribute('aria-label')).toBe('Desmarcar las misiones de «Uno»')
    expect(text('#astrub .mt-zone b')).toBe('Llevas 1 de 2')
    expect(toast()!.textContent).toContain('«Uno» completo')
    toast()!.querySelector('button')!.click()
    expect(stored()).toEqual([1])
    expect(pressed('astrub', 1)).toBe('false')
  })

  it('volver a tocarlo quita solo lo que marcó; si ya estaba, lo desmarca', async () => {
    done(1)
    await start()
    circle('astrub', 1)!.click()
    circle('astrub', 1)!.click()
    expect(stored()).toEqual([1])
    done(1, 2)
    changed(PROGRESS_KEY)
    circle('astrub', 1)!.click()
    expect(stored()).toEqual([])
  })

  it('de unas alternativas marca una, y del que pide algo más no dice que esté completo', async () => {
    await start()
    circle('astrub', 2)!.click()
    expect(stored()).toEqual([3])
    circle('vulkania', 2)!.click()
    expect(stored()).toEqual([3, 6, 7])
    expect(toast()!.textContent).toContain('Misiones de «Vivo» hechas')
  })
})

describe('«Juegas con …»', () => {
  it('arriba, con lo que lleva en total, y se muda a la cabecera de la zona que se abre', async () => {
    done(1, 2, 8)
    characters('lin', LIN, KIWI)
    await start()
    expect(button()!.closest('.mt-who')).not.toBeNull()
    expect(text('.play-now__t')).toBe('Juegas con LinTal Kasha, 2 logros completos')
    await open('astrub')
    expect($('#astrub .wm-zone__h > .play-now + .mt-zone')).not.toBeNull()
    expect(text('.play-now__t')).toBe('Juegas con LinTal Kasha')
    await open('')
    expect(button()!.closest('.mt-who')).not.toBeNull()
  })

  it('elegir a otro pide el cambio y cierra; al llegar, todo es suyo', async () => {
    characters('lin', LIN, KIWI)
    await start()
    const picked: string[] = []
    const onPick = (event: Event) => {
      event.preventDefault()
      picked.push((event as CustomEvent<{ id: string }>).detail.id)
    }
    window.addEventListener(PICK_CHARACTER_EVENT, onPick)
    button()!.click()
    expect($('dialog.play')!.hasAttribute('open')).toBe(true)
    // Sin misión que marcar no hay botón de abajo.
    expect($('.play__foot')).toBeNull()
    expect($('[data-pick="kiwi"]')!.getAttribute('aria-label')).toBe('Kiwi')
    $('[data-pick="kiwi"]')!.click()
    window.removeEventListener(PICK_CHARACTER_EVENT, onPick)
    expect(picked).toEqual(['kiwi'])
    expect($('dialog.play')!.hasAttribute('open')).toBe(false)
    characters('kiwi', LIN, KIWI)
    changed(CHARACTER_KEY)
    expect(text('.play-now__t b')).toBe('Juegas con Kiwi')
  })

  it('con una zona abierta, el selector dice quién la completó, y solo pide sus misiones', async () => {
    characters('lin', LIN, KIWI)
    team = { kiwi: [1, 2, 3, 8] }
    await start()
    expect(asked).toEqual([])
    await open('astrub')
    button()!.click()
    await vi.waitFor(() =>
      expect($('[data-pick="kiwi"]')!.getAttribute('aria-label')).toBe('Kiwi, completa'),
    )
    expect(asked).toEqual([[1, 2, 3, 4]])
    expect($('[data-pick="lin"]')!.getAttribute('aria-label')).toBe('Lin')
  })

  it('con uno solo se ve con quién, sin nada que elegir', async () => {
    characters('lin', LIN)
    await start()
    expect(button()!.disabled).toBe(true)
    expect(text('.play-now__t b')).toBe('Juegas con Lin')
    // Sin otro personaje no hace falta decir de quién es.
    expect(text('#astrub .mt-zone b')).toBe('Sin empezar')
  })

  it('con 99 personajes, el botón enseña cuatro caras y cuántos más', async () => {
    const many = Array.from({ length: 99 }, (_, i) => character(`c${i}`, `Personaje ${i}`))
    characters('c50', ...many)
    await start()
    expect(document.querySelectorAll('.play-now__h')).toHaveLength(4)
    expect(text('.play-now__more')).toBe('+95')
    expect(text('.play-now__t b')).toBe('Juegas con Personaje 50')
  })
})

describe('con todo el equipo', () => {
  const asTeam = () =>
    localStorage.setItem('ta-web:recent-characters', JSON.stringify(['*Tal Kasha', 'lin']))

  it('cuenta lo que completaron todos, y dice a quién le falta lo demás', async () => {
    done(1, 2, 3, 8)
    characters('lin', LIN, KIWI)
    asTeam()
    team = { kiwi: [1, 2, 5] }
    await start()
    await vi.waitFor(() => expect(text('#astrub .mt-zone b')).toBe('1 de 2 completos por todos'))
    expect(pressed('astrub', 1)).toBe('true')
    expect(pressed('astrub', 2)).toBe('false')
    expect(text(`${goal('astrub', 2)} .mt-goal`)).toBe('Falta Kiwi')
    expect(text(`${goal('vulkania', 1)} .mt-goal`)).toBe('Falta Lin')
    expect(text('#frigost .mt-zone b')).toBe('Ninguno completo por todos')
    expect(text('.play-now__t')).toBe(
      'Juegas con todo el equipoTal Kasha, 1 logro completo por todos',
    )
    // Todas las misiones de la página, una vez.
    expect(asked).toEqual([[1, 2, 3, 4, 5, 6, 7, 8]])
  })

  it('mientras no se sabe lo de los demás, no dice que les falte', async () => {
    done(1, 2)
    characters('lin', LIN, KIWI)
    asTeam()
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    vi.resetModules()
    const island = await import('@/components/game/quest-done-island')
    island.startQuestDone()
    await vi.waitFor(() => expect(button()).not.toBeNull())
    expect($('.mt-goal, .mt-do, .mt-zone')).toBeNull()
  })

  it('marca a quien le falta, cada uno en su sitio, y al repetir quita solo eso', async () => {
    done(1, 2)
    characters('lin', LIN, KIWI)
    asTeam()
    team = { kiwi: [1] }
    await start()
    await vi.waitFor(() => expect(pressed('astrub', 1)).toBe('false'))
    circle('astrub', 1)!.click()
    await vi.waitFor(() => expect(toast()?.textContent).toContain('«Uno» completo para Kiwi'))
    expect(pressed('astrub', 1)).toBe('true')
    expect(sent).toEqual([{ profile: 'kiwi', keys: ['2'] }])
    expect(stored()).toEqual([1, 2])

    circle('astrub', 1)!.click()
    await vi.waitFor(() => expect(sent).toHaveLength(2))
    expect(sent[1]).toEqual({ profile: 'kiwi', keys: ['2'] })
    expect(pressed('astrub', 1)).toBe('false')
    expect(stored()).toEqual([1, 2])
  })

  it.each(['al repetir', 'al repetir sin esperar', 'con «Deshacer»'])(
    '%s, lo que cada uno tenía a medias sigue a medias',
    async (how) => {
      done(1)
      const mine = readProgress(localStorage)
      mine.quests[2] = { o: 7, by: { c: 1, s: 'a' }, at: 1 }
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(mine))
      characters('lin', LIN, KIWI)
      asTeam()
      team = { kiwi: [1] }
      kept = { kiwi: { 2: { o: 9 } } }
      await start()
      await vi.waitFor(() => expect(pressed('astrub', 1)).toBe('false'))
      circle('astrub', 1)!.click()
      if (how !== 'al repetir sin esperar') {
        await vi.waitFor(() => expect(toast()?.textContent).toContain('«Uno» completo'))
      }
      expect(readProgress(localStorage).quests[2]!.o).toBe('done')

      if (how !== 'con «Deshacer»') circle('astrub', 1)!.click()
      else toast()!.querySelector<HTMLButtonElement>('.toast__act')!.click()
      await vi.waitFor(() => expect(sent).toHaveLength(2))
      expect(values).toEqual([{ o: 9 }])
      expect(readProgress(localStorage).quests[2]).toMatchObject({ o: 7, by: { c: 1, s: 'a' } })
      expect(pressed('astrub', 1)).toBe('false')
    },
  )
})

it('al salir de la página se apaga y al volver arranca con la nueva', async () => {
  characters('lin', LIN, KIWI)
  await start()
  document.body.replaceChildren()
  await vi.waitFor(() => expect($('.play-now')).toBeNull())
  done(8)
  const next = document.createElement('div')
  next.innerHTML = indexMarkup(zones)
  document.body.append(next)
  await vi.waitFor(() => expect(text('#frigost .mt-zone b')).toBe('Lin la completó'))
  expect(document.querySelectorAll('.play-now')).toHaveLength(1)
})
