import { describe, expect, it } from 'vitest'

import packageJson from '../../package.json'

// `pnpm start` es el arranque en local y en las pruebas E2E. Railway arranca Next sin pnpm,
// con las mismas opciones (.railway/railway.ts, tests/unit/railway-config.test.ts).
describe('pnpm start', () => {
  const start = packageJson.scripts.start

  // Medido en producción (2026-12-03): el heap de Node ocupaba 160-310 MB y el proceso, 970 MB.
  // La diferencia eran arenas de malloc de glibc, que crea hasta ocho por núcleo y no devuelve
  // al sistema lo que queda suelto en cada una. Railway cobra esa memoria.
  it('limita las arenas de malloc de glibc', () => {
    expect(start).toMatch(/(^| )MALLOC_ARENA_MAX=2 /)
  })

  // V8 dejaba crecer el espacio de objetos nuevos hasta 128 MB aunque lo vivo fueran 180 MB
  // en total (medido en producción el 2026-12-03). Con 16 MB recoge antes y ocupa menos.
  it('limita el espacio de objetos nuevos de V8', () => {
    expect(start).toMatch(/NODE_OPTIONS="[^"]*--max-semi-space-size=16[^"]*" /)
  })

  it('arranca next start sin los avisos de funciones obsoletas', () => {
    expect(start).toMatch(/NODE_OPTIONS="[^"]*--no-deprecation[^"]*" /)
    expect(start).toMatch(/ next start$/)
  })
})
