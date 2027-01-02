import { describe, expect, it } from 'vitest'

import { codeIn, readKofi } from '@/lib/support/kofi'
import { supportDays, supportEnd } from '@/lib/support/rules'

const DAY = 24 * 60 * 60 * 1000
const at = (iso: string) => new Date(iso)

const donation = {
  verification_token: 'x',
  message_id: 'm1',
  timestamp: '2027-01-05T10:00:00Z',
  type: 'Donation',
  from_name: 'Ana',
  message: 'Gracias Torre',
  amount: '5.00',
  currency: 'EUR',
  email: 'Ana@Example.com',
  kofi_transaction_id: 't1',
}

describe('los días que da un importe', () => {
  it.each([
    [0, 0],
    [399, 0],
    [400, 30],
    [799, 30],
    // Lo que sobra cuenta: una donación de 8 euros da lo mismo que dos de 4.
    [800, 60],
    [999, 60],
    [1000, 90],
    [1400, 120],
    [1899, 150],
    [1900, 180],
    [3599, 300],
    [3600, 365],
    [7200, 730],
  ])('%i céntimos: %i días', (cents, days) => {
    expect(supportDays(cents, 'EUR')).toBe(days)
  })

  it('más dinero nunca da menos días', () => {
    for (let cents = 0; cents < 10_000; cents += 1) {
      expect(supportDays(cents + 1, 'EUR')!).toBeGreaterThanOrEqual(supportDays(cents, 'EUR')!)
    }
  })

  it.each(['USD', 'GBP'])('en otra moneda no se decide solo: %s', (currency) => {
    expect(supportDays(500, currency)).toBeNull()
  })
})

describe('hasta cuándo dura un apoyo', () => {
  const now = at('2027-01-10T00:00:00Z')

  it('30 días desde que se da', () => {
    expect(supportEnd(null, now, 30)).toEqual(new Date(now.getTime() + 30 * DAY))
  })

  it('con un fin que ya pasó (un cobro en su margen) cuenta desde ahora', () => {
    const ended = new Date(now.getTime() - 2 * DAY)
    expect(supportEnd(ended, now, 30)).toEqual(new Date(now.getTime() + 30 * DAY))
  })

  it('se suma al final del Premium que ya tiene', () => {
    const current = at('2027-03-01T00:00:00Z')
    expect(supportEnd(current, now, 90)).toEqual(new Date(current.getTime() + 90 * DAY))
  })
})

describe('el aviso de Ko-fi', () => {
  it('lee una donación', () => {
    expect(readKofi(donation)).toEqual({
      kind: 'payment',
      ref: 't1',
      email: 'ana@example.com',
      name: 'Ana',
      message: 'Gracias Torre',
      amountCents: 500,
      currency: 'EUR',
      paidAt: at('2027-01-05T10:00:00Z'),
    })
  })

  it.each([
    ['5', 500],
    ['5.5', 550],
    ['12.34', 1234],
  ])('lee el importe %s', (amount, cents) => {
    expect(readKofi({ ...donation, amount })).toMatchObject({ amountCents: cents })
  })

  it('una membresía también cuenta', () => {
    expect(readKofi({ ...donation, type: 'Subscription' })).toMatchObject({ kind: 'payment' })
  })

  it.each(['Shop Order', 'Commission'])('un %s no es un apoyo', (type) => {
    expect(readKofi({ ...donation, type })).toEqual({ kind: 'ignored' })
  })

  it.each([
    ['sin id de pago', { kofi_transaction_id: '' }],
    ['con un importe que no es un número', { amount: 'mucho' }],
    ['con un importe negativo', { amount: '-5.00' }],
    ['sin moneda', { currency: undefined }],
  ])('%s no se entiende', (_, change) => {
    expect(readKofi({ ...donation, ...change })).toEqual({ kind: 'malformed' })
  })

  it('quita el carácter nulo, que Postgres no guarda', () => {
    expect(
      readKofi({ ...donation, from_name: 'A\0na', kofi_transaction_id: 't\x001' }),
    ).toMatchObject({
      name: 'Ana',
      ref: 't1',
    })
  })

  it('sin correo ni nombre sigue siendo un pago', () => {
    expect(readKofi({ ...donation, email: null, from_name: null, message: null })).toMatchObject({
      kind: 'payment',
      email: null,
      name: null,
      message: '',
    })
  })
})

describe('el código en el mensaje', () => {
  it.each([
    ['TA-ABCD2345', 'TA-ABCD2345'],
    ['hola torre, ta-abcd2345 gracias', 'TA-ABCD2345'],
    ['(TA-ABCD2345)', 'TA-ABCD2345'],
    ['TA-ABC', null],
    ['META-ABCD2345', null],
    ['', null],
  ])('%s', (message, code) => {
    expect(codeIn(message)).toBe(code)
  })
})
