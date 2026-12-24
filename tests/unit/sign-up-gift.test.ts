import { captureException } from '@sentry/nextjs'
import { describe, expect, it, vi } from 'vitest'

import { GIFT_ENDS, giftOpen } from '@/lib/members/gift'
import { hasSignUpGift } from '@/lib/members/sign-up-gift'
import type { Drizzle } from '@/lib/members/viewer'

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }))

// El regalo de Navidad se apaga solo: el último milisegundo del 31 de diciembre en España.
describe('hasta cuándo se regala Premium', () => {
  it('termina con el 31 de diciembre de España, como el que se dio a mano', () => {
    expect(GIFT_ENDS.toISOString()).toBe('2026-12-31T22:59:59.999Z')
  })

  it.each([
    ['antes del fin', -1, true],
    ['en el instante del fin', 0, false],
    ['después', 1, false],
  ])('%s', (_, offset, open) => {
    expect(giftOpen({}, new Date(GIFT_ENDS.getTime() + offset))).toBe(open)
  })

  it('MEMBERS_GIFT_DISABLED=1 lo apaga antes; cualquier otro valor lo deja', () => {
    const day = new Date('2026-12-25T12:00:00Z')
    expect(giftOpen({ MEMBERS_GIFT_DISABLED: ' 1 ' }, day)).toBe(false)
    expect(giftOpen({ MEMBERS_GIFT_DISABLED: '' }, day)).toBe(true)
    expect(giftOpen({ MEMBERS_GIFT_DISABLED: '0' }, day)).toBe(true)
  })
})

// La línea del regalo es un adorno: sin ella, la bienvenida sigue dejando crear el personaje.
describe('la bienvenida cuando no se puede leer el regalo', () => {
  const broken = () => {
    const select = vi.fn(() => {
      throw Object.assign(new Error('Failed query: params: ana@example.com'), { code: '57P01' })
    })
    return { select, db: { select } as unknown as Drizzle }
  }

  it('no enseña la línea y avisa a Sentry sin el correo', async () => {
    const now = new Date('2026-12-25T12:00:00Z')
    expect(await hasSignUpGift(broken().db, 'ana@example.com', now)).toBe(false)
    expect(captureException).toHaveBeenCalledTimes(1)
    const [error, context] = vi.mocked(captureException).mock.calls[0] ?? []
    expect((error as Error).message).toBe('No se pudo leer el regalo de Navidad (57P01)')
    expect((error as Error).cause).toBeUndefined()
    expect(context).toEqual({ tags: { operation: 'sign-up-gift' } })
  })

  it('después del fin ni pregunta a la base', async () => {
    const { db, select } = broken()
    expect(await hasSignUpGift(db, 'ana@example.com', GIFT_ENDS)).toBe(false)
    expect(select).not.toHaveBeenCalled()
  })
})
