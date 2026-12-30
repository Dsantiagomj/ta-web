// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { onProgressChange } from '@/lib/checklists/progress/follow'
import { PROGRESS_KEY, emptyProgress } from '@/lib/checklists/progress/store'
import { GUEST_KEY } from '@/lib/progress-sync/guest'
import { QUEUE_KEY, STATE_KEY, readState } from '@/lib/progress-sync/queue'
import { readCharacters } from '@/lib/checklists/progress/character'
import { activeSync, resetProgressSync, startProgressSync } from '@/lib/progress-sync/start'

// PROG-5 y PROG-6. El arranque: la primera vez que un perfil entra en este navegador con algo
// guardado se ofrece importar y no se envía ni se trae nada hasta que el miembro elige.

const openImport = vi.hoisted(() => vi.fn())
const show = vi.fn()
vi.mock('@/components/progress-sync/openImport', () => ({ openImport }))

const me = (profiles: unknown = [{ id: 'perfil-1', name: 'Principal', isDefault: true }]) => ({
  signedIn: true,
  name: 'Mariana',
  profiles,
})

const withProgress = () => {
  const p = emptyProgress()
  p.quests['1203'] = { o: 'done', at: 100 }
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(p))
}

let fetch: ReturnType<typeof vi.fn>
beforeEach(() => {
  window.localStorage.clear()
  openImport.mockReset().mockResolvedValue(undefined)
  fetch = vi
    .fn()
    .mockImplementation(
      async () => new Response(JSON.stringify({ profile: 'p', now: 5, entries: [], stored: 0 })),
    )
  vi.stubGlobal('fetch', fetch)
})
afterEach(() => {
  resetProgressSync()
  vi.unstubAllGlobals()
})

describe('arranque de la sincronización', () => {
  it('apunta si la cuenta lleva una imagen subida, y lo quita cuando deja de llevarla', async () => {
    await startProgressSync({ ...me(), avatarUploaded: true }, show)
    expect(readCharacters(window.localStorage)?.photo).toBe(true)
    await startProgressSync({ ...me(), avatarUploaded: false }, show)
    expect(readCharacters(window.localStorage)).not.toHaveProperty('photo')
  })

  it('primera vez con progreso guardado: abre el diálogo y no pide ni envía nada', async () => {
    withProgress()
    expect(await startProgressSync(me(), show)).toBeUndefined()
    expect(openImport).toHaveBeenCalledTimes(1)
    expect(openImport.mock.calls[0]![0]).toMatchObject({
      profile: { id: 'perfil-1', name: 'Principal' },
      findings: { found: true },
      show,
    })
    expect(fetch).not.toHaveBeenCalled()
    // Mientras se decide, lo que se marque no entra en la cola.
    window.localStorage.setItem(
      PROGRESS_KEY,
      JSON.stringify({ ...emptyProgress(), souls: { 1: 2 } }),
    )
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    expect(readState(window.localStorage)).toEqual({ v: 1, pending: true })
    expect(activeSync()).toBeUndefined()
  })

  it('primera vez con claves antiguas y nada más: también ofrece importar', async () => {
    window.localStorage.setItem('nebuloso:done', '{"1":true}')
    await startProgressSync(me(), show)
    expect(openImport).toHaveBeenCalledTimes(1)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('primera vez sin nada guardado: apunta el perfil y sincroniza sin diálogo', async () => {
    const sync = await startProgressSync(me(), show)
    expect(sync).toBeDefined()
    expect(openImport).not.toHaveBeenCalled()
    expect(readState(window.localStorage).profile).toBe('perfil-1')
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
  })

  it('un perfil ya apuntado en este navegador sincroniza sin preguntar otra vez', async () => {
    withProgress()
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'perfil-1' }))
    expect(await startProgressSync(me(), show)).toBeDefined()
    expect(openImport).not.toHaveBeenCalled()
  })

  it('otro perfil en el mismo navegador vuelve a ofrecer lo que haya', async () => {
    withProgress()
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'otro' }))
    await startProgressSync(me(), show)
    expect(openImport).toHaveBeenCalledTimes(1)
  })

  it('la cola que dejó otro perfil no se envía a la cuenta de quien entra', async () => {
    withProgress()
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'otro' }))
    window.localStorage.setItem(
      QUEUE_KEY,
      JSON.stringify([{ kind: 'quest', key: '1203', at: 100, value: { o: 'done' } }]),
    )
    await startProgressSync(me(), show)
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
    // Lo del navegador se queda: se ofrece en el diálogo, no se sube solo.
    expect(window.localStorage.getItem(PROGRESS_KEY)).not.toBeNull()
  })

  it('arranca una sola vez por página, aunque se pida dos veces', async () => {
    const [a, b] = await Promise.all([startProgressSync(me(), show), startProgressSync(me(), show)])
    expect(a ?? b).toBeDefined()
    expect(activeSync()).toBeDefined()
  })

  it('sin perfiles en la respuesta (nada a lo que atar lo importado), sincroniza como siempre', async () => {
    withProgress()
    expect(await startProgressSync(me([]), show)).toBeDefined()
    expect(openImport).not.toHaveBeenCalled()
  })
})

describe('el personaje elegido (PREM-1)', () => {
  const three = [
    {
      id: 'lin',
      name: 'Lin',
      isDefault: true,
      server: 'Tal Kasha',
      head: '/l.webp',
      readOnly: false,
    },
    { id: 'kiwi', name: 'Kiwi', isDefault: false, server: null, head: null, readOnly: true },
  ]

  it('otro personaje de la misma cuenta ya atado sincroniza sin ofrecer importar', async () => {
    withProgress()
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi' }))
    expect(await startProgressSync(me(three), show)).toBeDefined()
    expect(openImport).not.toHaveBeenCalled()
    expect(readState(window.localStorage).profile).toBe('kiwi')
    // Trae lo de Kiwi, no lo del principal.
    await vi.waitFor(() =>
      expect(fetch.mock.calls.map(([url]) => url)).toContain('/api/progress?profile=kiwi'),
    )
  })

  it('deja a las islas la lista de personajes y cuál está activo', async () => {
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'kiwi' }))
    await startProgressSync(me(three), show)
    expect(readCharacters(window.localStorage)).toEqual({
      v: 1,
      active: 'kiwi',
      list: [
        { id: 'lin', name: 'Lin', server: 'Tal Kasha', head: '/l.webp', readOnly: false },
        { id: 'kiwi', name: 'Kiwi', server: null, head: null, readOnly: true },
      ],
    })
  })

  it('sin nada atado todavía, el activo es el principal', async () => {
    await startProgressSync(me(three), show)
    expect(readCharacters(window.localStorage)?.active).toBe('lin')
  })
})

describe('la oferta ya contestada en la cuenta (UX-01)', () => {
  const offered = (profiles?: unknown) => ({ ...me(profiles), importOffered: true })
  const stash = () => JSON.parse(window.localStorage.getItem(GUEST_KEY) ?? 'null')
  const local = () => JSON.parse(window.localStorage.getItem(PROGRESS_KEY) ?? 'null')

  it('con progreso en este navegador no abre el diálogo: lo aparta y no lo sube', async () => {
    withProgress()
    expect(await startProgressSync(offered(), show)).toBeDefined()
    expect(openImport).not.toHaveBeenCalled()
    expect(stash().quests['1203']).toEqual({ o: 'done', at: 100 })
    expect(local()?.quests?.['1203']).toBeUndefined()
    expect(readState(window.localStorage).profile).toBe('perfil-1')
    // Trae lo del personaje, pero nada de lo apartado sale hacia la cuenta.
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'POST')).toEqual([])
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
  })

  it('al apartar avisa a las islas de la página para que no vuelvan a guardar lo apartado', async () => {
    withProgress()
    const heard = vi.fn()
    const stop = onProgressChange(heard)
    try {
      await startProgressSync(offered(), show)
    } finally {
      stop()
    }
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it('sin nada que apartar no avisa de un cambio de progreso', async () => {
    const heard = vi.fn()
    const stop = onProgressChange(heard)
    try {
      await startProgressSync(offered(), show)
    } finally {
      stop()
    }
    expect(heard).not.toHaveBeenCalled()
  })

  it('lo apartado antes se junta con lo nuevo: de cada clave queda lo más reciente', async () => {
    const old = emptyProgress()
    old.quests['1203'] = { o: 2, at: 50 }
    old.quests['77'] = { o: 'done', at: 60 }
    window.localStorage.setItem(GUEST_KEY, JSON.stringify(old))
    withProgress()
    await startProgressSync(offered(), show)
    expect(stash().quests).toEqual({
      '1203': { o: 'done', at: 100 },
      '77': { o: 'done', at: 60 },
    })
  })

  it('con solo claves antiguas no abre el diálogo ni las toca', async () => {
    window.localStorage.setItem('nebuloso:done', '{"1":true}')
    await startProgressSync(offered(), show)
    expect(openImport).not.toHaveBeenCalled()
    expect(window.localStorage.getItem('nebuloso:done')).toBe('{"1":true}')
    expect(readState(window.localStorage).profile).toBe('perfil-1')
  })

  it('lo que dejó otra cuenta (salió con la sesión caducada) se aparta, no se sube', async () => {
    withProgress()
    window.localStorage.setItem(STATE_KEY, JSON.stringify({ v: 1, profile: 'de-otra-cuenta' }))
    await startProgressSync(offered(), show)
    expect(stash().quests['1203']).toEqual({ o: 'done', at: 100 })
    expect(window.localStorage.getItem(QUEUE_KEY)).toBeNull()
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(fetch.mock.calls.filter(([, init]) => init?.method === 'POST')).toEqual([])
  })

  it('sin nada en el navegador sincroniza como siempre y no aparta nada', async () => {
    expect(await startProgressSync(offered(), show)).toBeDefined()
    expect(window.localStorage.getItem(GUEST_KEY)).toBeNull()
    expect(openImport).not.toHaveBeenCalled()
  })

  it('sin contestar todavía (importOffered false) ofrece importar como antes', async () => {
    withProgress()
    await startProgressSync({ ...me(), importOffered: false }, show)
    expect(openImport).toHaveBeenCalledTimes(1)
    expect(window.localStorage.getItem(GUEST_KEY)).toBeNull()
  })

  it('lo del planificador que quedó sin enviar sale al entrar, menos el de solo lectura y el ajeno', async () => {
    withProgress()
    for (const id of ['perfil-1', 'perfil-2', 'ajeno']) {
      window.localStorage.setItem(`ta-web:planner:${id}`, '{"picks":["ocre"]}')
    }
    const profiles = [
      { id: 'perfil-1', name: 'Principal', isDefault: true },
      { id: 'perfil-2', name: 'Otro', isDefault: false, readOnly: true },
    ]
    // Sale aunque el diálogo de importar siga sin contestar: es de un personaje con nombre.
    await startProgressSync(me(profiles), show)
    expect(openImport).toHaveBeenCalledTimes(1)
    const sent = fetch.mock.calls.map(([, init]) =>
      JSON.parse((init as RequestInit).body as string),
    )
    expect(sent).toMatchObject([{ profile: 'perfil-1', entries: [{ key: 'pick:ocre' }] }])
    const saved = (id: string) => JSON.parse(window.localStorage.getItem(`ta-web:planner:${id}`)!)
    await vi.waitFor(() => expect(saved('perfil-1').unsent).toEqual([]))
    expect(saved('perfil-1').picks).toEqual(['ocre'])
    expect(saved('perfil-2')).toEqual({ picks: ['ocre'] })
  })
})
