import { describe, expect, it } from 'vitest'

import {
  DEFAULT_EMAIL_SIGN_UPS_PER_DAY,
  DEFAULT_EMAIL_SIGN_UPS_PER_IP_PER_DAY,
  emailSignUpsPerDay,
  emailSignUpsPerIpPerDay,
  ipSignUpKey,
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

describe('emailSignUpsPerIpPerDay (S4)', () => {
  it('sin variable, 10 registros por IP y día', () => {
    expect(DEFAULT_EMAIL_SIGN_UPS_PER_IP_PER_DAY).toBe(10)
    expect(emailSignUpsPerIpPerDay({})).toBe(10)
  })

  it.each([
    ['3', 3],
    [' 25 ', 25],
  ])('con %j vale %i', (raw, expected) => {
    expect(emailSignUpsPerIpPerDay({ MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY: raw })).toBe(expected)
  })

  it.each(['', 'abc', '0', '-1', '2.5', '1e3'])('%j deja el de siempre', (raw) => {
    expect(emailSignUpsPerIpPerDay({ MEMBERS_EMAIL_SIGNUPS_PER_IP_PER_DAY: raw })).toBe(10)
  })
})

describe('ipSignUpKey (S4)', () => {
  it('una IPv6 malformada no rompe el registro: cuenta como su propio texto', () => {
    const secret = 's'.repeat(32)
    const at = Date.UTC(2026, 11, 14, 12)
    for (const ip of ['1::2::3', '1:2:3:4:5:6:7:8:9::1', '::1:2:3:4:5:6:7:8:9']) {
      expect(() => ipSignUpKey(secret, ip, at), ip).not.toThrow()
    }
    expect(ipSignUpKey(secret, '1::2::3', at).key).not.toBe(ipSignUpKey(secret, '1::2::4', at).key)
  })

  const secret = 'secreto-de-prueba-secreto-de-prueba'
  const noon = Date.UTC(2026, 11, 14, 12)

  it('no lleva la IP y cambia con el día UTC, no antes', () => {
    const today = ipSignUpKey(secret, '203.0.113.7', noon)
    expect(today.key).not.toContain('203.0.113.7')
    expect(today.key).toMatch(/^signup-ip:2026-12-14:/)
    expect(today.expiresAt).toBe(Date.UTC(2026, 11, 15))
    expect(ipSignUpKey(secret, '203.0.113.7', Date.UTC(2026, 11, 14, 23, 59)).key).toBe(today.key)
    expect(ipSignUpKey(secret, '203.0.113.7', Date.UTC(2026, 11, 15)).key).not.toBe(today.key)
  })

  it('una IP v4 es una cubeta y otra IP, otra', () => {
    const a = ipSignUpKey(secret, '203.0.113.7', noon).key
    expect(ipSignUpKey(secret, '203.0.113.8', noon).key).not.toBe(a)
  })

  it('en IPv6 cuenta el /64: las direcciones de un mismo prefijo comparten cubeta', () => {
    const a = ipSignUpKey(secret, '2001:db8:0:1::1', noon).key
    expect(ipSignUpKey(secret, '2001:0db8:0:1:abcd:ef01:2345:6789', noon).key).toBe(a)
    expect(ipSignUpKey(secret, '2001:db8:0:2::1', noon).key).not.toBe(a)
  })

  it('una IPv4 escrita como IPv6 cuenta como la IPv4', () => {
    expect(ipSignUpKey(secret, '::ffff:203.0.113.7', noon).key).toBe(
      ipSignUpKey(secret, '203.0.113.7', noon).key,
    )
  })
})
