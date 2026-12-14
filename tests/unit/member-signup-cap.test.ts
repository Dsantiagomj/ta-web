import { describe, expect, it } from 'vitest'

import {
  DEFAULT_EMAIL_SIGN_UPS_PER_DAY,
  emailSignUpsPerDay,
  startOfUtcDay,
} from '@/lib/members/sign-up-cap'

describe('emailSignUpsPerDay', () => {
  it('sin variable, el tope es el de siempre', () => {
    expect(DEFAULT_EMAIL_SIGN_UPS_PER_DAY).toBe(50)
    expect(emailSignUpsPerDay({})).toBe(50)
  })

  it.each([
    ['10', 10],
    [' 80 ', 80],
    ['0', 0],
  ])('con %j vale %i', (raw, expected) => {
    expect(emailSignUpsPerDay({ MEMBERS_EMAIL_SIGNUPS_PER_DAY: raw })).toBe(expected)
  })

  it.each(['', 'abc', '-1', '2.5', '1e3'])(
    'un valor que no es un entero (%j) deja el de siempre',
    (raw) => {
      expect(emailSignUpsPerDay({ MEMBERS_EMAIL_SIGNUPS_PER_DAY: raw })).toBe(50)
    },
  )
})

describe('startOfUtcDay', () => {
  it('es la medianoche UTC del día, también de noche en Colombia', () => {
    // 2026-12-14 23:30 en Colombia (UTC-5) ya es el 15 en UTC.
    const now = Date.UTC(2026, 11, 15, 4, 30)
    expect(startOfUtcDay(now).toISOString()).toBe('2026-12-15T00:00:00.000Z')
  })
})
