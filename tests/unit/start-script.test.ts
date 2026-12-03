import { describe, expect, it } from 'vitest'

import packageJson from '../../package.json'

describe('pnpm start', () => {
  // Medido en producción (2026-12-03): el heap de Node ocupaba 160-310 MB y el proceso, 970 MB.
  // La diferencia eran arenas de malloc de glibc, que crea hasta ocho por núcleo y no devuelve
  // al sistema lo que queda suelto en cada una. Railway cobra esa memoria.
  it('limita las arenas de malloc de glibc', () => {
    expect(packageJson.scripts.start).toMatch(/(^| )MALLOC_ARENA_MAX=2 /)
  })

  it('arranca next start sin los avisos de funciones obsoletas', () => {
    expect(packageJson.scripts.start).toMatch(/(^| )NODE_OPTIONS=--no-deprecation /)
    expect(packageJson.scripts.start).toMatch(/ next start$/)
  })
})
