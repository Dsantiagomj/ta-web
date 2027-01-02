import { captureMessage } from '@sentry/nextjs'
import { describe, expect, it, vi } from 'vitest'

import { loadMetalogros } from '@/app/(frontend)/site-data'
import {
  CACHE_ENTRY_LIMIT,
  CACHE_ENTRY_WARN_AT,
  cacheEntrySize,
  warnNearCacheLimit,
} from '@/lib/site/cache-size'

const read = vi.hoisted(() => vi.fn())
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('payload', () => ({ getPayload: async () => ({}) }))
vi.mock('@sentry/nextjs', () => ({ captureMessage: vi.fn() }))
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }))
vi.mock('@/lib/achievements/queries', () => ({ readMetalogrosIndex: vi.fn() }))
vi.mock('@/lib/achievements/metalogros', () => ({ metalogrosIndexView: read }))

// Next no guarda una entrada de unstable_cache de más de 2 MB y lo dice en un log que nadie mira
// hasta que la página va lenta. Antes de llegar al límite, la lectura avisa con el nombre de la
// entrada y lo que pesa.

const entry = {
  area: 'checklists',
  slug: 'checklist-x',
  label: 'La checklist checklist-x',
  trimIn: 'src/lib/checklists/compact.ts',
}
const ofSize = (chars: number) => ({ text: 'x'.repeat(chars) })

describe('cacheEntrySize', () => {
  it('mide el JSON de la entrada como Next, con el valor dentro como texto', () => {
    const value = { a: 'ñ"' }
    const body = JSON.stringify(value)
    const entry = JSON.stringify({
      kind: 'FETCH',
      data: { headers: {}, body, status: 200, url: '' },
      revalidate: 600,
    })
    expect(cacheEntrySize(value)).toBe(entry.length)
  })

  it('el límite es el de Next y el aviso salta antes', () => {
    expect(CACHE_ENTRY_LIMIT).toBe(2 * 1024 * 1024)
    expect(CACHE_ENTRY_WARN_AT).toBeLessThan(CACHE_ENTRY_LIMIT)
    expect(CACHE_ENTRY_WARN_AT).toBe(CACHE_ENTRY_LIMIT * 0.75)
  })
})

// El índice de metalogros guarda la vista ya calculada: 0,2 MB con 223 logros. Si un cambio la
// hace crecer, lo mismo que las checklists.
describe('el índice de metalogros', () => {
  it('avisa cerca del límite, y lo guardado no cambia', async () => {
    const view = ofSize(CACHE_ENTRY_WARN_AT)
    read.mockReturnValue(view)
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await loadMetalogros()).toBe(view)
    expect(log).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/^El índice de metalogros pesa 1\.50 MB/),
    )
    log.mockRestore()
  })
})

describe('warnNearCacheLimit', () => {
  it('no dice nada por debajo del umbral y devuelve el valor', () => {
    const log = vi.fn()
    const value = ofSize(1000)
    expect(warnNearCacheLimit(entry, value, log)).toBe(value)
    expect(log).not.toHaveBeenCalled()
  })

  it('avisa con el slug y el tamaño al pasar el umbral', () => {
    const log = vi.fn()
    warnNearCacheLimit(entry, ofSize(CACHE_ENTRY_WARN_AT), log)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0][0]).toMatch(/checklist-x/)
    expect(log.mock.calls[0][0]).toMatch(/2 MB/)
    expect(log.mock.calls[0][1]).toMatchObject({ area: 'checklists', slug: 'checklist-x' })
    expect(log.mock.calls[0][1].size).toBeGreaterThanOrEqual(CACHE_ENTRY_WARN_AT)
  })

  it('cada entrada se avisa una vez por proceso: la misma se genera muchas veces al día', () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(captureMessage).mockClear()
    const big = ofSize(CACHE_ENTRY_WARN_AT)
    for (const slug of ['una', 'una', 'otra', 'una']) warnNearCacheLimit({ ...entry, slug }, big)
    expect(log).toHaveBeenCalledTimes(2)
    expect(captureMessage).toHaveBeenCalledTimes(2)
    log.mockRestore()
  })

  it('con null (no hay checklist) no mide nada', () => {
    const log = vi.fn()
    expect(warnNearCacheLimit(entry, null, log)).toBeNull()
    expect(log).not.toHaveBeenCalled()
  })
})
