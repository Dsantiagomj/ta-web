import { describe, expect, it, vi } from 'vitest'

import {
  CACHE_ENTRY_LIMIT,
  CACHE_ENTRY_WARN_AT,
  cacheEntrySize,
  warnNearCacheLimit,
} from '@/lib/checklists/cache-size'

// Next no guarda una entrada de unstable_cache de más de 2 MB y lo dice en un log que nadie mira
// hasta que la página va lenta. Antes de llegar al límite, la lectura avisa con el nombre de la
// checklist y lo que pesa.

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

describe('warnNearCacheLimit', () => {
  it('no dice nada por debajo del umbral y devuelve el valor', () => {
    const log = vi.fn()
    const value = ofSize(1000)
    expect(warnNearCacheLimit('checklist-x', value, log)).toBe(value)
    expect(log).not.toHaveBeenCalled()
  })

  it('avisa con el slug y el tamaño al pasar el umbral', () => {
    const log = vi.fn()
    warnNearCacheLimit('checklist-x', ofSize(CACHE_ENTRY_WARN_AT), log)
    expect(log).toHaveBeenCalledTimes(1)
    expect(log.mock.calls[0][0]).toMatch(/checklist-x/)
    expect(log.mock.calls[0][0]).toMatch(/2 MB/)
    expect(log.mock.calls[0][1]).toMatchObject({ slug: 'checklist-x' })
    expect(log.mock.calls[0][1].size).toBeGreaterThanOrEqual(CACHE_ENTRY_WARN_AT)
  })

  it('con null (no hay checklist) no mide nada', () => {
    const log = vi.fn()
    expect(warnNearCacheLimit('nada', null, log)).toBeNull()
    expect(log).not.toHaveBeenCalled()
  })
})
