// @vitest-environment happy-dom
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setPlan } from '@/components/almanax/plan-store'
import { PanelNavClient } from '@/components/admin/panel-nav/PanelNavClient'
import { ReplyNotice } from '@/components/board/ReplyNotice'
import { useDraft } from '@/components/board/use-draft'
import { hideDone } from '@/components/achievement/hide-done'
import { hasSavedWay } from '@/components/board/saved-way'
import { forgetWay, saveWay } from '@/components/board/way-back'
import { TradeNotice } from '@/components/trades/TradeNotice'
import { LIST } from '@/components/trades/view'
import * as tradesWay from '@/components/trades/way-back'
import { createBackup } from '@/components/checklist/progress-shared'
import { setSettings } from '@/components/checklist/settings'
import { bestOf, noteGame } from '@/components/games/best'
import { recordWay } from '@/components/dofus/way-record'
import { savedStep, saveStep } from '@/components/game/overlay/read-guide'
import { takeGrown } from '@/components/game/overlay/grown'
import { setSetting, useOverlaySettings } from '@/components/game/overlay/settings'
import { applyPremium } from '@/components/theme-picker/picker-ui'
import { NoticeClose } from '@/components/home/NoticeClose'
import { newsNoticeScript } from '@/components/news/seen-script'
import { recalledEmail, rememberEmail } from '@/components/members/entrar/pending-email'
import { BOARD_WAY_BACK_KEY } from '@/lib/browser-storage/board-keys'
import { NOTICE_CLOSED_KEY } from '@/lib/browser-storage/keys'
import {
  HIDE_DONE_KEY,
  METALOGROS_BAND_KEY,
  METALOGROS_CITY_KEY,
} from '@/lib/browser-storage/metalogros-keys'
import { sessionStore, writeText } from '@/lib/browser-storage/storage'
import { readCharacters, writeCharacters } from '@/lib/checklists/progress/character'
import { noteRecent, readRecent } from '@/lib/checklists/progress/character-list'
import { pendingLegacy } from '@/lib/checklists/progress/legacy-keys'
import { migrateSouls } from '@/lib/checklists/progress/souls'
import { emptyProgress, readProgress, writeProgress } from '@/lib/checklists/progress/store'
import { seeLatestNews } from '@/lib/news/seen'
import { readDevice, writeDevice } from '@/lib/offline/device'
import { readSaved, writeSaved } from '@/lib/planner/client/sync'
import { readGuest, stashGuest } from '@/lib/progress-sync/guest'
import { enqueue, readQueue, readState, writeState } from '@/lib/progress-sync/queue'
import { createSync } from '@/lib/progress-sync/sync'
import { readResume, writeResume } from '@/lib/resume/record'
import { saveModePreference } from '@/lib/theme/mode-client'
import { modeScript } from '@/lib/theme/mode-script'
import { changeTheme } from '@/lib/theme/theme-client'

// SA-43. Lo que la web guarda en el navegador de cada lector: el nombre de cada clave y su texto,
// letra por letra. Cambiar cualquiera de los dos pierde lo que alguien ya tiene guardado, así que
// esta prueba no se adapta a un cambio: si falla, lo que está mal es el cambio.

vi.mock('@payloadcms/ui', () => ({
  useConfig: () => ({ config: { routes: { admin: '/admin' } } }),
}))
vi.mock('next/navigation', () => ({ usePathname: () => '/admin' }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const storage = window.localStorage
/** Todo lo guardado, tal cual. */
const all = (area: Storage = storage) =>
  Object.fromEntries(Object.keys(area).map((key) => [key, area.getItem(key)]))

let clean: (() => void)[] = []
function mount(node: ReactNode): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  act(() => root.render(node))
  clean.push(() => {
    act(() => root.unmount())
    host.remove()
  })
  return host
}
const click = (host: HTMLElement) =>
  act(async () => host.querySelector<HTMLElement>('button')?.click())

beforeEach(() => {
  storage.clear()
  window.sessionStorage.clear()
})
afterEach(() => {
  for (const run of clean) run()
  clean = []
  vi.restoreAllMocks()
})

const PROGRESS =
  '{"v":1,"quests":{"12":{"o":"done","by":{"c":7,"s":"p1"},"at":10},"13":{"o":2,"at":11}},' +
  '"steps":{"p1":{"done":true,"at":10,"auto":true}},"prereqs":{"7:nivel":12},' +
  '"owned":{"99#p1":13},"souls":{"62":14},"soulCounts":{"62":3},"migrated":{"nebuloso":15},' +
  '"gone":{"quests":{"14":16},"steps":{},"prereqs":{},"owned":{},"souls":{}}}'

/** Quién lo escribió, al final de lo guardado (`Trail`, store.ts): una pestaña y su número. */
const TRAIL = /^(.*?),("b":"t\w+",)?"w":\{"t\w+":\d+\}\}$/
const withoutTrail = (text: string | null) => {
  expect(text).toMatch(TRAIL)
  return text!.replace(TRAIL, '$1}')
}

describe('el progreso', () => {
  it('ta-web:progress', () => {
    storage.setItem('ta-web:progress', PROGRESS)
    const progress = readProgress(storage)
    expect(progress).toEqual(JSON.parse(PROGRESS))
    storage.clear()
    writeProgress(storage, progress)
    expect(Object.keys(all())).toEqual(['ta-web:progress'])
    expect(withoutTrail(storage.getItem('ta-web:progress'))).toBe(PROGRESS)
    // No es parte del progreso: leerlo no lo trae, así que no va en ninguna copia.
    expect(readProgress(storage)).toEqual(JSON.parse(PROGRESS))
  })

  it('ta-web:progress vacío', () => {
    writeProgress(storage, emptyProgress())
    expect(withoutTrail(storage.getItem('ta-web:progress'))).toBe(
      '{"v":1,"quests":{},"steps":{},"prereqs":{},"owned":{},"souls":{},"migrated":{}}',
    )
  })

  it('ta-web:progress-guest: el mismo formato que el progreso', () => {
    storage.setItem('ta-web:progress', PROGRESS)
    stashGuest(storage)
    expect(storage.getItem('ta-web:progress-guest')).toBe(PROGRESS)
    expect(withoutTrail(storage.getItem('ta-web:progress'))).toBe(
      '{"v":1,"quests":{},"steps":{},"prereqs":{},"owned":{},"souls":{},"migrated":{"nebuloso":15}}',
    )
    expect(readGuest(storage)).toEqual(JSON.parse(PROGRESS))
  })

  it('sin Premium, la misma misión en cada checklist: «checklist:misión», también lo quitado', () => {
    const text =
      '{"v":1,"quests":{"12":{"o":"done","at":9},"7:12":{"o":"done","by":{"c":7,"s":"p1"},"at":10}},' +
      '"steps":{},"prereqs":{},"owned":{},"souls":{},"migrated":{},' +
      '"gone":{"quests":{"8:12":11},"steps":{},"prereqs":{},"owned":{},"souls":{}}}'
    storage.setItem('ta-web:progress', text)
    writeProgress(storage, readProgress(storage))
    expect(withoutTrail(storage.getItem('ta-web:progress'))).toBe(text)
  })

  it('ta-web:compartidas-hasta: la hora en que se acabó Premium', () => {
    const me = { signedIn: true, entitlements: [] } as unknown as Parameters<typeof applyPremium>[0]
    applyPremium({ ...me, sharedUntil: 1798502400000 } as typeof me)
    expect(storage.getItem('ta-web:compartidas-hasta')).toBe('1798502400000')
    applyPremium(me)
    expect(storage.getItem('ta-web:compartidas-hasta')).toBeNull()
  })

  it('ta-web:novedades-vistas: el día en la cabecera y el de /novedades', () => {
    new Function(newsNoticeScript('2026-12-30'))()
    expect(all()).toEqual({ 'ta-web:novedades-vistas': '2026-12-30 2026-12-30' })
    document.documentElement.setAttribute('data-news', '2027-01-02')
    seeLatestNews()
    expect(all()).toEqual({ 'ta-web:novedades-vistas': '2027-01-02 2026-12-30' })
  })

  it('ta-web:progress-queue', () => {
    const entry = { kind: 'soul', key: '62', at: 10 } as const
    enqueue(storage, [entry])
    expect(all()).toEqual({
      'ta-web:progress-queue': '{"v":1,"e":[{"kind":"soul","key":"62","at":10}]}',
    })
    expect(readQueue(storage)).toEqual([entry])
  })

  it('ta-web:progress-sync', () => {
    const state = {
      v: 1,
      profile: 'p',
      retryAt: 1,
      capturedAt: 2,
      declined: true,
      leftOut: true,
      importTarget: 'q',
      importId: 'i',
    } as const
    writeState(storage, state)
    expect(all()).toEqual({
      'ta-web:progress-sync':
        '{"v":1,"profile":"p","retryAt":1,"capturedAt":2,"declined":true,"leftOut":true,"importTarget":"q","importId":"i"}',
    })
    expect(readState(storage)).toEqual(state)
    writeState(storage, { v: 1, pending: true })
    expect(storage.getItem('ta-web:progress-sync')).toBe('{"v":1,"pending":true}')
    expect(readState(storage)).toEqual({ v: 1, pending: true })
  })

  it('ta-web:progress-sync-lock, mientras se envía sin Web Locks', async () => {
    const seen: (string | null)[] = []
    enqueue(storage, [{ kind: 'soul', key: '62', at: 10 }])
    const sync = createSync({
      storage,
      locks: null,
      tabId: 't',
      now: () => 1000,
      fetch: async () => {
        seen.push(storage.getItem('ta-web:progress-sync-lock'))
        return new Response('{"stored":1,"skipped":0,"now":1}')
      },
    })
    await sync.flush()
    expect(seen).toEqual(['{"id":"t","until":21000}'])
    expect(storage.getItem('ta-web:progress-sync-lock')).toBeNull()
  })

  it('ta-web:backup-at', () => {
    vi.useFakeTimers({ now: 1_700_000_000_000 })
    clean.push(() => vi.useRealTimers())
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    createBackup({ get: emptyProgress, toast: () => {} }).download()
    expect(all()).toEqual({ 'ta-web:backup-at': '1700000000000' })
  })
})

describe('la cuenta', () => {
  const list = [{ id: 'p', name: 'Lin', server: 'Tylezia', head: '/c.webp', readOnly: false }]

  it('ta-web:character', () => {
    writeCharacters(storage, { v: 1, active: 'p', list })
    expect(all()).toEqual({
      'ta-web:character':
        '{"v":1,"active":"p","list":[{"id":"p","name":"Lin","server":"Tylezia","head":"/c.webp","readOnly":false}]}',
    })
    expect(readCharacters(storage)).toEqual({ v: 1, active: 'p', list })
    writeCharacters(storage, null)
    expect(all()).toEqual({})
  })

  it('ta-web:recent-characters', () => {
    noteRecent(storage, 'q', 'p')
    expect(all()).toEqual({ 'ta-web:recent-characters': '["q","p"]' })
    expect(readRecent(storage)).toEqual(['q', 'p'])
  })

  it('ta-web:planner:<personaje>', () => {
    const text =
      '{"picks":["ocre"],"runs":["1+2@7"],"owned":{"9":3},"dungeons":["4"],' +
      '"at":{"pick:ocre":5,"run:1+2@7":6,"owned:9":7,"dungeon:4":8},"unsent":["owned:9"]}'
    storage.setItem('ta-web:planner:p', text)
    const saved = readSaved(storage, 'p')
    storage.clear()
    writeSaved(storage, 'p', saved)
    expect(all()).toEqual({ 'ta-web:planner:p': text })
  })

  it('ta-web:resume', () => {
    const entry = {
      kind: 'guide',
      path: '/una-guia',
      title: 'Una guía',
      n: 2,
      total: 5,
      step: 'Habla',
      at: 9,
    } as const
    writeResume(storage, 'p', entry)
    writeResume(storage, null, entry)
    const text = JSON.stringify(entry)
    expect(all()).toEqual({ 'ta-web:resume': `{"v":1,"by":{"p":${text},"-":${text}}}` })
    expect(readResume(storage, 'p')).toEqual(entry)
  })

  it('ta-web:offline', () => {
    const text =
      '{"on":false,"shell":{"at":1,"assets":["/a.js"]},"guides":{"7":{"slug":"g","title":"G","at":2,"assets":[]}}}'
    storage.setItem('ta-web:offline', text)
    const device = readDevice(storage)
    storage.clear()
    writeDevice(storage, device)
    expect(all()).toEqual({ 'ta-web:offline': text })
  })

  it('ta-web:entrar-correo, solo en esta pestaña', () => {
    rememberEmail('lin@example.com')
    expect(all()).toEqual({})
    expect(all(window.sessionStorage)).toEqual({ 'ta-web:entrar-correo': 'lin@example.com' })
    expect(recalledEmail()).toBe('lin@example.com')
  })
})

describe('lo escogido en este navegador', () => {
  it('ta-theme y ta-mode, y el script del <head> los lee', () => {
    changeTheme('bonta')
    saveModePreference('light')
    expect(all()).toEqual({ 'ta-theme': 'bonta', 'ta-mode': 'light' })
    expect(modeScript).toContain("pick('ta-mode'")
    expect(modeScript).toContain("pick('ta-theme'")
  })

  it('ta-web:notice-closed, y el script del <head> lo lee', async () => {
    const host = mount(
      <NoticeClose id="abc1" storageKey={NOTICE_CLOSED_KEY} endsAt={null} label="Cerrar">
        x
      </NoticeClose>,
    )
    await click(host)
    expect(all()).toEqual({ 'ta-web:notice-closed': 'abc1' })
    expect(modeScript).toContain("localStorage.getItem('ta-web:notice-closed')")
  })

  it('ta-encima:<guía>', () => {
    saveStep(() => storage, 'una-guia', 'ana', 3)
    expect(all()).toEqual({ 'ta-encima:una-guia': '{"ana":3}' })
    expect(savedStep(() => storage, 'una-guia', 'ana', 5)).toBe(3)
    // Hasta que cada personaje tuvo el suyo, el número solo.
    storage.setItem('ta-encima:una-guia', '2')
    expect(savedStep(() => storage, 'una-guia', 'ana', 5)).toBe(2)
  })

  it('ta-encima-ajustes, y el tamaño de ta-encima:tamano hasta que se cambia algo', async () => {
    function Size() {
      const { size } = useOverlaySettings()
      return <button onClick={() => setSetting('shots', 'wide')}>{size}</button>
    }
    storage.setItem('ta-encima:tamano', '1')
    const host = mount(<Size />)
    expect(host.textContent).toBe('1')
    expect(all()).toEqual({ 'ta-encima:tamano': '1' })
    await click(host)
    expect(all()).toEqual({
      'ta-encima-ajustes': '{"shots":"wide","size":"1","mode":"page","after":"next"}',
    })
    expect(host.textContent).toBe('1')
  })

  it('ta-web:checklist-settings', () => {
    setSettings({ done: 'hide' })
    expect(all()).toEqual({
      'ta-web:checklist-settings':
        '{"open":"next","after":"next","done":"hide","list":"full","owned":"show",' +
        '"quests":"full","optional":"show","souls":"show","size":"2","ocre":"show"}',
    })
  })

  it('ta-web:almanax', () => {
    setPlan({ mode: 'free', count: 40 })
    expect(all()).toEqual({
      'ta-web:almanax': '{"days":"week","mode":"free","server":null,"count":40}',
    })
  })

  it('ta-encima-agrandada: se lee una vez y se quita', () => {
    storage.setItem('ta-encima-agrandada', '1')
    expect(takeGrown(window)).toBe(true)
    expect(all()).toEqual({})
    expect(takeGrown(window)).toBe(false)
  })

  it('ta-panel-nav-folds', async () => {
    storage.setItem('ta-panel-nav-folds', '{"otro":true}')
    const fold = { type: 'fold', id: 'juego', label: 'Juego', icon: 'game', items: [] }
    const model = { main: [{ id: 'm', nodes: [fold] }], footer: [] }
    const host = mount(
      <PanelNavClient model={model as unknown as Parameters<typeof PanelNavClient>[0]['model']} />,
    )
    await click(host)
    expect(all()).toEqual({ 'ta-panel-nav-folds': '{"otro":true,"juego":true}' })
  })
})

describe('las guías de Dofus', () => {
  it('ta-web:camino-dofus, solo en esta pestaña', () => {
    window.history.replaceState(null, '', '/dofus-ocre')
    const host = document.createElement('div')
    host.innerHTML = '<h1 class="darr__n">Dofus Ocre</h1>'
    recordWay(host, ['/a.avif 800w'])
    window.history.replaceState(null, '', '/')
    expect(all()).toEqual({})
    expect(all(window.sessionStorage)).toEqual({
      'ta-web:camino-dofus':
        '{"slug":"dofus-ocre","name":"Dofus Ocre","color":"","egg":"","art":"","place":"",' +
        '"scenes":["/a.avif 800w"],"stops":[],"quests":[],"before":[]}',
    })
  })
})

describe('el tablero de anuncios', () => {
  it('ta-web:tablero-borradores, solo en esta pestaña', async () => {
    function Draft() {
      const [draft, change] = useDraft('step:p1', { note: '' })
      return <button onClick={() => change({ note: 'Esta noche' })}>{draft.note}</button>
    }
    const host = mount(<Draft />)
    await click(host)
    expect(all()).toEqual({})
    expect(all(window.sessionStorage)).toEqual({
      'ta-web:tablero-borradores': '{"step:p1":{"note":"Esta noche"}}',
    })
    expect(mount(<Draft />).textContent).toBe('Esta noche')
  })

  it('ta-web:tablero-vuelta, solo en esta pestaña', () => {
    const way = {
      href: '/#paso-9',
      label: 'Volver al paso 9',
      place: 'step:p1',
      y: 40,
      inner: 5,
      mine: false,
      post: '',
      form: false,
    }
    saveWay(way)
    expect(all()).toEqual({})
    expect(all(window.sessionStorage)).toEqual({ 'ta-web:tablero-vuelta': JSON.stringify(way) })
    expect(hasSavedWay(BOARD_WAY_BACK_KEY)).toBe(true)
    forgetWay()
    expect(all(window.sessionStorage)).toEqual({})
  })

  it('ta-web:tablero-aviso', () => {
    const reply = {
      id: 'm1',
      post: 'a1',
      target: 'Nebuloso',
      name: 'Bruma',
      head: null,
      body: 'Voy contigo.',
    }
    mount(<ReplyNotice latest={reply} />)
    expect(all()).toEqual({ 'ta-web:tablero-aviso': reply.id })
  })
})

describe('los intercambios de almas', () => {
  it('ta-web:tablero-intercambios-vuelta, solo en esta pestaña', () => {
    const way = { href: '/lista-ocre', label: 'Volver a la lista del Ocre', y: 40, ...LIST }
    tradesWay.saveWay(way)
    expect(all()).toEqual({})
    expect(all(window.sessionStorage)).toEqual({
      'ta-web:tablero-intercambios-vuelta': JSON.stringify(way),
    })
    tradesWay.forgetWay()
    expect(all(window.sessionStorage)).toEqual({})
  })

  it('ta-web:tablero-intercambios-aviso', () => {
    const latest = { id: 'e1', trade: 't1', kind: 'accept', name: 'Bruma', head: null, body: null }
    mount(<TradeNotice latest={latest} />)
    expect(all()).toEqual({ 'ta-web:tablero-intercambios-aviso': 'e1' })
  })
})

describe('los metalogros', () => {
  it('ta-web:metalogros-nivel, en la sesión: el nivel elegido, para volver de un logro con él', () => {
    // El marcado entero del buscador, en metalogros-island.test.tsx.
    writeText(sessionStore(), METALOGROS_BAND_KEY, '51-100')
    expect(sessionStorage.getItem('ta-web:metalogros-nivel')).toBe('51-100')
    writeText(sessionStore(), METALOGROS_CITY_KEY, 'brakmar')
    expect(sessionStorage.getItem('ta-web:metalogros-ciudad')).toBe('brakmar')
    expect(all()).toEqual({})
  })
})

describe('lo hecho, sin ver', () => {
  it('ta-web:ocultar-hechos, igual en /metalogros y en cada logro; apagado, nada', () => {
    const { node } = hideDone('Ocultar los hechos', () => {})
    node.click()
    expect(all()).toEqual({ [HIDE_DONE_KEY]: '1' })
    expect(HIDE_DONE_KEY).toBe('ta-web:ocultar-hechos')
    node.click()
    expect(all()).toEqual({})
  })
})

describe('los juegos', () => {
  it('ta-web:juegos, la mejor partida de cada uno', () => {
    noteGame('mapa', 3200)
    noteGame('monstruo', 900)
    noteGame('mapa', 100)
    expect(all()).toEqual({ 'ta-web:juegos': '{"mapa":3200,"monstruo":900}' })
    expect(bestOf('mapa')).toBe(3200)
  })
})

describe('lo de silvestre-checklist: se lee, nunca se escribe', () => {
  it('las claves que cuentan, por su nombre', () => {
    const own = ['done', 'questPos', 'questObjective', 'prereqs', 'owned'].map((k) => `mia:${k}`)
    for (const key of [...own, 'dofus_mia_clean_v1', 'dofus-checklists:shared']) {
      expect(pendingLegacy([key], 'mia', {}), key).toBe(true)
    }
    for (const name of ['silvestre', 'hielos', 'global', 'nebuloso', 'todos']) {
      expect(pendingLegacy([`${name}:questObjective`], 'mia', {}), name).toBe(true)
      expect(pendingLegacy([`${name}:owned`], 'mia', {}), name).toBe(true)
      expect(pendingLegacy([`${name}:done`], 'mia', {}), name).toBe(false)
    }
  })

  it('cosecha:done', () => {
    storage.setItem('cosecha:done', '[62,63]')
    const input = { keys: ['cosecha:done'], read: (key: string) => storage.getItem(key), now: 5 }
    expect(migrateSouls(emptyProgress(), input).souls).toEqual({ 62: 5, 63: 5 })
    expect(all()).toEqual({ 'cosecha:done': '[62,63]' })
  })
})
