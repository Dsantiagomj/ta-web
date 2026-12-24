import { describe, expect, it } from 'vitest'

import { GIFT_ENDS, giftOpen } from '@/lib/members/gift'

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
