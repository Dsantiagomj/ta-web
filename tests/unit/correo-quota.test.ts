import { describe, expect, it, vi } from 'vitest'

import {
  countResendSend,
  quotaCrossing,
  quotaKeys,
  recordResendSend,
} from '@/lib/members/email-quota'

// OPS-4: la cuota gratuita de Resend (100 al día, 3.000 al mes) se avisa al 70 % y al 100 %.
describe('quotaCrossing', () => {
  it('avisa una sola vez al cruzar el 70 % y otra al llegar al 100 %', () => {
    expect(quotaCrossing(69, 100)).toBeUndefined()
    expect(quotaCrossing(70, 100)).toBe('warning')
    expect(quotaCrossing(71, 100)).toBeUndefined()
    expect(quotaCrossing(99, 100)).toBeUndefined()
    expect(quotaCrossing(100, 100)).toBe('full')
    expect(quotaCrossing(2099, 3000)).toBeUndefined()
    expect(quotaCrossing(2100, 3000)).toBe('warning')
  })
})

describe('quotaKeys', () => {
  it('el día y el mes son UTC y cada día nuevo tiene su clave', () => {
    const late = Date.UTC(2026, 11, 11, 23, 59, 59)
    const next = Date.UTC(2026, 11, 12, 0, 0, 0)
    expect(quotaKeys(late).day.key).toBe('email-quota:d:2026-12-11')
    expect(quotaKeys(next).day.key).toBe('email-quota:d:2026-12-12')
    expect(quotaKeys(late).month.key).toBe('email-quota:m:2026-12')
    expect(quotaKeys(next).month.key).toBe('email-quota:m:2026-12')
    // La fila vive hasta el final del periodo: la limpieza de Better Auth no la toca antes.
    expect(quotaKeys(late).day.expiresAt).toBe(Date.UTC(2026, 11, 12))
    expect(quotaKeys(late).month.expiresAt).toBe(Date.UTC(2027, 0, 1))
  })
})

describe('recordResendSend', () => {
  function counter(start: Record<string, number> = {}) {
    const counts = { ...start }
    return {
      counts,
      increment: vi.fn(async (key: string) => (counts[key] = (counts[key] ?? 0) + 1)),
    }
  }
  const now = Date.UTC(2026, 11, 11, 12)

  it('del envío 69 al 70 del día avisa una vez; el 100 avisa otra; el día siguiente cuenta de cero', async () => {
    const { increment } = counter({ 'email-quota:d:2026-12-11': 68 })
    const alert = vi.fn()
    await recordResendSend({ increment, alert, now: () => now }) // 69
    expect(alert).not.toHaveBeenCalled()
    await recordResendSend({ increment, alert, now: () => now }) // 70
    expect(alert).toHaveBeenCalledOnce()
    expect(alert.mock.calls[0][0]).toMatchObject({ scope: 'day', level: 'warning', count: 70 })
    await recordResendSend({ increment, alert, now: () => now }) // 71
    expect(alert).toHaveBeenCalledOnce()
    for (let n = 72; n <= 100; n++) await recordResendSend({ increment, alert, now: () => now })
    expect(alert).toHaveBeenCalledTimes(2)
    expect(alert.mock.calls[1][0]).toMatchObject({ scope: 'day', level: 'full', count: 100 })
    alert.mockClear()
    await recordResendSend({ increment, alert, now: () => now + 24 * 3600 * 1000 })
    expect(alert).not.toHaveBeenCalled()
  })

  it('el mes avisa a las 2.100', async () => {
    const { increment } = counter({ 'email-quota:m:2026-12': 2099 })
    const alert = vi.fn()
    await recordResendSend({ increment, alert, now: () => now })
    expect(alert).toHaveBeenCalledOnce()
    expect(alert.mock.calls[0][0]).toMatchObject({ scope: 'month', count: 2100 })
  })
})

describe('countResendSend', () => {
  it('nunca lanza: un fallo de la base no impide el envío', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(
      countResendSend({
        increment: async () => {
          throw new Error('base caída')
        },
      }),
    ).resolves.toBeUndefined()
    expect(error).toHaveBeenCalled()
    error.mockRestore()
  })
})
