import { describe, expect, it } from 'vitest'

import { formatAmount } from '@/lib/guides/display'

describe('formatAmount', () => {
  it('separa los miles con un espacio que no parte la cifra', () => {
    expect(formatAmount(1)).toBe('1')
    expect(formatAmount(390)).toBe('390')
    expect(formatAmount(16380)).toBe('16 380')
    expect(formatAmount(3000000)).toBe('3 000 000')
  })
})
