import { describe, expect, it } from 'vitest'

import {
  DEFAULT_EMAIL_SIGN_UPS_PER_DAY,
  DEFAULT_EMAIL_SIGN_UPS_PER_IP_PER_DAY,
  emailSignUpsPerDay,
  emailSignUpsPerIpPerDay,
  signUpFits,
  signUpKeys,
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

describe('signUpFits (SA-09)', () => {
  const limits = { perDay: 50, perIp: 10 }
  const fits = (total: number, ip: number, network = ip) =>
    signUpFits({ total, from: { ip, network } }, limits)

  it('en la primera mitad entra cualquiera hasta el tope de su IP', () => {
    expect(fits(0, 0)).toBe(true)
    expect(fits(24, 9)).toBe(true)
    expect(fits(24, 10)).toBe(false)
  })

  it('en la segunda mitad solo entra una red sin registros hoy', () => {
    expect(fits(25, 0)).toBe(true)
    expect(fits(49, 0)).toBe(true)
    expect(fits(25, 1)).toBe(false)
    expect(fits(25, 0, 1)).toBe(false)
  })

  it('con el día lleno no entra nadie', () => {
    expect(fits(50, 0)).toBe(false)
    expect(signUpFits({ total: 0, from: null }, { perDay: 0, perIp: 10 })).toBe(false)
  })

  it('sin IP conocida, solo la primera mitad', () => {
    expect(signUpFits({ total: 24, from: null }, limits)).toBe(true)
    expect(signUpFits({ total: 25, from: null }, limits)).toBe(false)
  })

  it('con un tope impar la reserva redondea hacia abajo', () => {
    const odd = { perDay: 3, perIp: 10 }
    expect(signUpFits({ total: 1, from: null }, odd)).toBe(true)
    expect(signUpFits({ total: 2, from: null }, odd)).toBe(false)
  })
})

describe('signUpKeys', () => {
  const ipKey = (key: string, ip: string, now: number) => signUpKeys(key, ip, now).from!.ip
  const networkKey = (ip: string) => signUpKeys(secret, ip, noon).from!.network

  it('una IPv6 malformada no rompe el registro: cuenta como su propio texto', () => {
    const secret = 's'.repeat(32)
    const at = Date.UTC(2026, 11, 14, 12)
    for (const ip of ['1::2::3', '1:2:3:4:5:6:7:8:9::1', '::1:2:3:4:5:6:7:8:9']) {
      expect(() => signUpKeys(secret, ip, at), ip).not.toThrow()
    }
    expect(ipKey(secret, '1::2::3', at)).not.toBe(ipKey(secret, '1::2::4', at))
  })

  const secret = 'secreto-de-prueba-secreto-de-prueba'
  const noon = Date.UTC(2026, 11, 14, 12)

  it('no lleva la IP y cambia con el día UTC, no antes', () => {
    const today = signUpKeys(secret, '203.0.113.7', noon)
    expect(JSON.stringify(today)).not.toContain('203.0.113.7')
    expect(today.day).toBe('signup-day:2026-12-14')
    expect(today.from!.ip).toMatch(/^signup-ip:2026-12-14:/)
    expect(today.from!.network).toMatch(/^signup-net:2026-12-14:/)
    expect(today.expiresAt).toBe(Date.UTC(2026, 11, 15))
    expect(signUpKeys(secret, '203.0.113.7', Date.UTC(2026, 11, 14, 23, 59))).toEqual(today)
    expect(ipKey(secret, '203.0.113.7', Date.UTC(2026, 11, 15))).not.toBe(today.from!.ip)
  })

  it('sin IP solo queda el contador del día', () => {
    expect(signUpKeys(secret, null, noon).from).toBeNull()
  })

  it('la red de una v4 es la propia IP; la de una v6, su /48', () => {
    expect(networkKey('203.0.113.7')).not.toBe(networkKey('203.0.113.8'))
    expect(networkKey('2001:db8:5:1::1')).toBe(networkKey('2001:db8:5:ffff::9'))
    expect(networkKey('2001:db8:5:1::1')).not.toBe(networkKey('2001:db8:6:1::1'))
  })

  it('una IP v4 es una cubeta y otra IP, otra', () => {
    const a = ipKey(secret, '203.0.113.7', noon)
    expect(ipKey(secret, '203.0.113.8', noon)).not.toBe(a)
  })

  it('en IPv6 cuenta el /64: las direcciones de un mismo prefijo comparten cubeta', () => {
    const a = ipKey(secret, '2001:db8:0:1::1', noon)
    expect(ipKey(secret, '2001:0db8:0:1:abcd:ef01:2345:6789', noon)).toBe(a)
    expect(ipKey(secret, '2001:db8:0:2::1', noon)).not.toBe(a)
  })

  it('una IPv4 escrita como IPv6 cuenta como la IPv4', () => {
    expect(ipKey(secret, '::ffff:203.0.113.7', noon)).toBe(ipKey(secret, '203.0.113.7', noon))
  })
})
