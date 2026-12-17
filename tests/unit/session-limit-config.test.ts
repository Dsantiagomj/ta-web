import { describe, expect, it } from 'vitest'

import { DEFAULT_FREE_SESSIONS, freeSessionLimit } from '@/lib/members/session-limit-config'
import * as legacy from '@/lib/members/session-limit'

// El número de dispositivos de la cuenta gratis vive en un módulo sin base de datos: lo leen
// las pantallas (/premium, la suscripción, privacidad) sin arrastrar drizzle.
describe('session-limit-config', () => {
  it('son 2 mientras no haya cobros', () => {
    expect(DEFAULT_FREE_SESSIONS).toBe(2)
    expect(freeSessionLimit({})).toBe(2)
  })

  it('MEMBERS_FREE_SESSIONS manda si es un entero de 1 en adelante', () => {
    expect(freeSessionLimit({ MEMBERS_FREE_SESSIONS: '1' })).toBe(1)
    expect(freeSessionLimit({ MEMBERS_FREE_SESSIONS: '0' })).toBe(2)
    expect(freeSessionLimit({ MEMBERS_FREE_SESSIONS: 'x' })).toBe(2)
  })

  it('session-limit sigue exportando lo mismo', () => {
    expect(legacy.freeSessionLimit).toBe(freeSessionLimit)
    expect(legacy.DEFAULT_FREE_SESSIONS).toBe(DEFAULT_FREE_SESSIONS)
  })
})
