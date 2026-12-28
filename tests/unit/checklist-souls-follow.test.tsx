// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { SoulsList, SoulsStrip, SoulsTools } from '@/components/checklist/SoulsParts'
import { startSouls } from '@/components/checklist/souls-ui'
import { QUEUE_KEY, STATE_KEY } from '@/lib/browser-storage/keys'
import { setSoul, setSoulCount } from '@/lib/checklists/progress/souls'
import { shownSouls } from '@/lib/checklists/progress/souls-shown'
import { PROGRESS_KEY, readProgress, type Progress } from '@/lib/checklists/progress/store'
import { soulsView, type SoulsData } from '@/lib/checklists/souls'
import { beforeSignOut } from '@/lib/progress-sync/signout'
import { activeSync, resetProgressSync, startProgressSync } from '@/lib/progress-sync/start'
import { switchCharacter } from '@/lib/progress-sync/switch'
import type { Checklist } from '@/payload-types'

// SA-44. La checklist del Ocre abierta y todo lo que cambia el progreso por fuera: otra pestaña,
// entrar, cambiar de personaje, cerrar sesión, quedarse sin red. La siguiente marca parte siempre
// de lo que hay guardado: ni devuelve lo que ya no es de este navegador ni borra lo que llegó.

vi.mock('@/components/progress-sync/openImport', () => ({ openImport: vi.fn() }))

const saved = () => readProgress(localStorage)
/** Lo que guarda otra pestaña, cuando su aviso aún no llegó (o la página estaba dormida). */
const otherTab = (change: (p: Progress) => Progress) =>
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(change(saved())))

let stop: (() => void) | undefined
beforeEach(() => {
  localStorage.clear()
  window.history.replaceState(null, '', '/lista')
})
afterEach(() => {
  stop?.()
  stop = undefined
  resetProgressSync()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

describe('las almas del Ocre', () => {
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
    stages: [{ objectives: [bring(62), bring(63), bring(64)] }],
    monsters: Object.fromEntries(
      [62, 63, 64].map((id) => [id, { name: `Alma ${id}`, levels: [20], subAreaId: 1 }]),
    ),
    subareas: { 1: { name: 'Castillo de Arena', areaName: 'Astrub' } },
    dungeons: [],
    siteUrl: 'https://torrentearcano.com',
  }
  const view = soulsView(data)
  const box = (id: number) =>
    document.querySelector<HTMLInputElement>(`[data-sl-view="stage"] [data-sl-own="${id}"]`)!
  const tick = (id: number) => box(id).click()
  const painted = () => [62, 63, 64].filter((id) => box(id).checked)

  const profiles = ['lin', 'kiwi'].map((id) => ({
    id,
    name: id,
    isDefault: id === 'lin',
    server: null,
    head: null,
    readOnly: false,
  }))
  const me = { signedIn: true, name: 'Mariana', profiles }
  /** Lo que se envía a la cuenta. */
  let sent: { profile?: string; entries: { key: string }[] }[]

  beforeEach(() => {
    sent = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === 'POST') {
          sent.push(JSON.parse(String(init.body)))
          return Response.json({ stored: 1, skipped: 0, now: 9_000 })
        }
        const entries = url.includes('profile=kiwi') ? [{ kind: 'soul', key: '64', at: 300 }] : []
        return Response.json({ profile: 'x', now: 9_000, entries })
      }),
    )
    document.body.innerHTML = renderToStaticMarkup(
      <>
        <main className="ck sl">
          <section className="ck-win sl-win">
            <SoulsStrip view={view} />
            <SoulsTools view={view} />
            <SoulsList view={view} regions />
          </section>
        </main>
      </>,
    )
  })

  /** Entra con Lin, que ya se sincronizaba en este navegador. */
  const signIn = async () => {
    localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'lin', capturedAt: 100 }))
    await startProgressSync(me, vi.fn())
  }

  it('dice qué almas se ven marcadas, también las de otra pestaña, y al irse, nada', () => {
    stop = startSouls(view.island)
    tick(62)
    expect(Object.keys(shownSouls()!.souls)).toEqual(['62'])
    otherTab((p) => setSoulCount(p, 63, 3, 200))
    window.dispatchEvent(new StorageEvent('storage', { key: PROGRESS_KEY }))
    expect(shownSouls()!.soulCounts).toEqual({ 63: 3 })
    stop()
    stop = undefined
    expect(shownSouls()).toBeNull()
  })

  it('lo antiguo que no cabe al traerlo se ve igual, sin tocar lo guardado', () => {
    localStorage.setItem('cosecha:done', JSON.stringify([63]))
    const setItem = localStorage.setItem.bind(localStorage)
    const full = vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
      if (key === PROGRESS_KEY) throw new DOMException('lleno', 'QuotaExceededError')
      setItem(key, value)
    })
    try {
      stop = startSouls(view.island)
      expect(painted()).toEqual([63])
      expect(localStorage.getItem(PROGRESS_KEY)).toBeNull()
    } finally {
      full.mockRestore()
    }
    // En cuanto hay sitio, entra con la siguiente marca.
    tick(62)
    expect(Object.keys(saved().souls)).toEqual(['62', '63'])
    expect(saved().migrated.cosecha).toBeGreaterThan(0)
  })

  it('marcar no borra lo que otra pestaña guardó: ni sus almas ni sus cantidades', () => {
    stop = startSouls(view.island)
    otherTab((p) => setSoulCount(p, 62, 5, 1))
    tick(63)
    expect(Object.keys(saved().souls).sort()).toEqual(['62', '63'])
    expect(saved().soulCounts).toEqual({ 62: 5 })
    expect(painted()).toEqual([62, 63])
  })

  it('al entrar, lo apartado se despinta y no vuelve con la siguiente marca', async () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(setSoul(saved(), 62, true, 100)))
    stop = startSouls(view.island)
    expect(painted()).toEqual([62])
    await startProgressSync({ ...me, importOffered: true }, vi.fn())
    expect(painted()).toEqual([])
    tick(63)
    expect(Object.keys(saved().souls)).toEqual(['63'])
  })

  it('al cambiar de personaje enseña lo del nuevo, y la siguiente marca es suya', async () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(setSoul(saved(), 62, true, 100)))
    await signIn()
    stop = startSouls(view.island)
    expect(await switchCharacter('kiwi')).toBe('ok')
    expect(painted()).toEqual([64])
    tick(63)
    expect(Object.keys(saved().souls).sort()).toEqual(['63', '64'])
    expect(await activeSync()!.flush()).toBe('ok')
    expect(sent.at(-1)).toMatchObject({ profile: 'kiwi', entries: [{ key: '63' }] })
  })

  it('tras cerrar sesión, una marca antes de recargar no devuelve lo de la cuenta', async () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(setSoul(saved(), 62, true, 100)))
    await signIn()
    stop = startSouls(view.island)
    expect(await beforeSignOut()).toBe(true)
    tick(63)
    expect(Object.keys(saved().souls)).toEqual(['63'])
  })

  it('sin conexión se marca igual: queda en el navegador y en la cola', async () => {
    await signIn()
    stop = startSouls(view.island)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('sin red')))
    tick(63)
    expect(Object.keys(saved().souls)).toEqual(['63'])
    expect(localStorage.getItem(QUEUE_KEY)).toContain('"63"')
    expect(painted()).toEqual([63])
  })
})
