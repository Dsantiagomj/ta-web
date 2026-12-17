import { describe, expect, it, vi } from 'vitest'

import { OFFLINE_KEY, readDevice, type OfflineDevice } from '@/lib/offline/device'
import { REFRESH_MS, SHELL_PATH, switchDevice, syncDevice, type SyncDeps } from '@/lib/offline/sync'

// PREM-14 (S25): la sincronización deja en el dispositivo una copia de cada guía guardada de un
// miembro Premium, la renueva cuando envejece y borra todo si deja de ser Premium o apaga el
// interruptor de este dispositivo.
const NOW = 1_800_000_000_000

function memoryStorage(seed?: OfflineDevice) {
  const data = new Map<string, string>()
  if (seed) data.set(OFFLINE_KEY, JSON.stringify(seed))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

function setup(seed?: OfflineDevice, options: { online?: boolean; fail?: string[] } = {}) {
  const saved: string[] = []
  const deps: SyncDeps = {
    storage: memoryStorage(seed),
    now: () => NOW,
    online: () => options.online ?? true,
    register: vi.fn(async () => {}),
    unregister: vi.fn(async () => {}),
    save: vi.fn(async (path: string) => {
      if (options.fail?.includes(path)) throw new Error('offline copy failed: 500')
      saved.push(path)
      return [
        `https://torrentearcano.com/_next/static/chunks${path}.js`,
        'https://torrentearcano.com/_next/static/css/app.css',
      ]
    }),
    prune: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
  }
  return { deps, saved }
}

const guide = (id: number, slug: string, title = slug) => ({ id, slug, title })

describe('syncDevice', () => {
  it('un miembro Premium guarda la página sin conexión y cada guía, y registra el worker', async () => {
    const { deps, saved } = setup()

    const device = await syncDevice(
      'premium',
      [guide(1, 'un-hierro-particular'), guide(2, 'tranquilidad')],
      deps,
    )

    expect(deps.register).toHaveBeenCalled()
    expect(saved).toEqual([SHELL_PATH, '/un-hierro-particular', '/tranquilidad'])
    expect(device.on).toBe(true)
    expect(device.guides['1']).toEqual({
      slug: 'un-hierro-particular',
      title: 'un-hierro-particular',
      at: NOW,
      assets: [
        'https://torrentearcano.com/_next/static/chunks/un-hierro-particular.js',
        'https://torrentearcano.com/_next/static/css/app.css',
      ],
    })
    expect(readDevice(deps.storage)).toEqual(device)
  })

  it('no vuelve a bajar una copia reciente; sí una vieja o una guía que cambió de slug', async () => {
    const fresh = { slug: 'tranquilidad', title: 't', at: NOW - 1000, assets: [] }
    const old = { slug: 'viaje', title: 'v', at: NOW - REFRESH_MS - 1, assets: [] }
    const moved = { slug: 'nombre-viejo', title: 'm', at: NOW - 1000, assets: [] }
    const shell = { at: NOW - 1000, assets: [] }
    const { deps, saved } = setup({ on: true, shell, guides: { '2': fresh, '3': old, '4': moved } })

    await syncDevice(
      'premium',
      [guide(2, 'tranquilidad'), guide(3, 'viaje'), guide(4, 'nombre-nuevo')],
      deps,
    )

    expect(saved).toEqual(['/viaje', '/nombre-nuevo'])
  })

  it('quita del dispositivo las guías que ya no están en la lista y deja solo sus archivos', async () => {
    const shell = { at: NOW, assets: ['https://torrentearcano.com/shell.js'] }
    const kept = {
      slug: 'tranquilidad',
      title: 't',
      at: NOW,
      assets: ['https://torrentearcano.com/a.js'],
    }
    const gone = { slug: 'viaje', title: 'v', at: NOW, assets: ['https://torrentearcano.com/b.js'] }
    const { deps } = setup({ on: true, shell, guides: { '2': kept, '3': gone } })

    const device = await syncDevice('premium', [guide(2, 'tranquilidad')], deps)

    expect(Object.keys(device.guides)).toEqual(['2'])
    expect(deps.prune).toHaveBeenCalledWith({
      pages: [SHELL_PATH, '/tranquilidad'],
      assets: ['https://torrentearcano.com/shell.js', 'https://torrentearcano.com/a.js'],
    })
  })

  it('una copia que falla se salta sin perder la anterior ni parar las demás', async () => {
    const old = { slug: 'viaje', title: 'v', at: NOW - REFRESH_MS - 1, assets: ['x'] }
    const { deps, saved } = setup({ on: true, guides: { '3': old } }, { fail: ['/viaje'] })

    const device = await syncDevice('premium', [guide(3, 'viaje'), guide(4, 'otra')], deps)

    expect(device.guides['3']).toEqual(old)
    expect(saved).toContain('/otra')
  })

  it('sin red no baja nada ni borra nada', async () => {
    const seed = {
      on: true,
      guides: { '2': { slug: 'tranquilidad', title: 't', at: 0, assets: [] } },
    }
    const { deps } = setup(seed, { online: false })

    const device = await syncDevice('premium', [], deps)

    expect(deps.save).not.toHaveBeenCalled()
    expect(deps.prune).not.toHaveBeenCalled()
    expect(device).toEqual(seed)
  })

  it('sin Premium (gratis o terminado) borra las copias, el estado y el worker', async () => {
    for (const plan of ['free', 'lapsed'] as const) {
      const { deps } = setup({
        on: true,
        guides: { '2': { slug: 't', title: 't', at: NOW, assets: [] } },
      })

      const device = await syncDevice(plan, [guide(2, 't')], deps)

      expect(deps.clear).toHaveBeenCalled()
      expect(deps.unregister).toHaveBeenCalled()
      expect(deps.save).not.toHaveBeenCalled()
      expect(deps.register).not.toHaveBeenCalled()
      expect(device).toEqual({ on: true, guides: {} })
      expect(deps.storage.getItem(OFFLINE_KEY)).toBeNull()
    }
  })

  it('con el interruptor apagado no baja nada ni registra el worker', async () => {
    const { deps } = setup({ on: false, guides: {} })

    const device = await syncDevice('premium', [guide(2, 't')], deps)

    expect(deps.save).not.toHaveBeenCalled()
    expect(deps.register).not.toHaveBeenCalled()
    expect(device.on).toBe(false)
  })

  it('avisa del progreso: qué guía se está bajando y cuando termina', async () => {
    const { deps } = setup()
    const seen: (number | null)[] = []

    await syncDevice('premium', [guide(1, 'a'), guide(2, 'b')], deps, (_, downloading) =>
      seen.push(downloading),
    )

    expect(seen).toEqual([1, 2, null])
  })
})

describe('syncDevice con el dispositivo apagado a mitad', () => {
  it('si otra pestaña apaga o sale de la cuenta mientras baja, para y vuelve a borrar', async () => {
    for (const midway of ['off', 'forgotten'] as const) {
      const { deps, saved } = setup()
      deps.save = vi.fn(async (path: string) => {
        saved.push(path)
        if (path === '/a') {
          if (midway === 'off') deps.storage.setItem(OFFLINE_KEY, '{"on":false,"guides":{}}')
          else deps.storage.removeItem(OFFLINE_KEY)
        }
        return []
      })

      await syncDevice('premium', [guide(1, 'a'), guide(2, 'b')], deps)

      expect(saved, midway).toEqual([SHELL_PATH, '/a'])
      expect(deps.clear, midway).toHaveBeenCalled()
      expect(deps.unregister, midway).toHaveBeenCalled()
      expect(deps.prune, midway).not.toHaveBeenCalled()
      expect(deps.storage.getItem(OFFLINE_KEY), midway).toBe(
        midway === 'off' ? '{"on":false,"guides":{}}' : null,
      )
    }
  })
})

describe('switchDevice', () => {
  it('apagar borra las copias y el worker y recuerda que está apagado', async () => {
    const { deps } = setup({
      on: true,
      guides: { '2': { slug: 't', title: 't', at: NOW, assets: [] } },
    })

    const device = await switchDevice(false, deps)

    expect(deps.clear).toHaveBeenCalled()
    expect(deps.unregister).toHaveBeenCalled()
    expect(device).toEqual({ on: false, guides: {} })
    expect(readDevice(deps.storage)).toEqual({ on: false, guides: {} })
  })

  it('encender lo recuerda; la siguiente sincronización baja las copias', async () => {
    const { deps } = setup({ on: false, guides: {} })

    expect(await switchDevice(true, deps)).toEqual({ on: true, guides: {} })
    expect(readDevice(deps.storage).on).toBe(true)
  })
})

describe('readDevice', () => {
  it('sin nada guardado, o con basura, está encendido y vacío', () => {
    expect(readDevice(memoryStorage())).toEqual({ on: true, guides: {} })
    const broken = memoryStorage()
    broken.setItem(OFFLINE_KEY, '{no es json')
    expect(readDevice(broken)).toEqual({ on: true, guides: {} })
  })
})
