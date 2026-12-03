import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { clearDataCache } from '../../scripts/clear-data-cache.ts'

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('clearDataCache', () => {
  it('vacía la caché de datos y las páginas guardadas (ISR): una base nueva no puede verse tapada por las de la anterior', () => {
    const build = mkdtempSync(join(tmpdir(), 'clear-cache-'))
    dirs.push(build)
    const data = join(build, 'cache/fetch-cache')
    const pages = join(build, 'server/route-cache')
    const compiled = join(build, 'server/app')
    for (const dir of [data, pages, compiled]) {
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'x'), 'x')
    }

    clearDataCache(build)

    expect(existsSync(data)).toBe(false)
    expect(existsSync(pages)).toBe(false)
    // Lo que pintó el build se queda.
    expect(existsSync(join(compiled, 'x'))).toBe(true)
  })
})
