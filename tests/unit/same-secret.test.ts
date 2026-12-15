import { describe, expect, it } from 'vitest'

import { sameSecret } from '@/lib/http/same-secret'

describe('sameSecret', () => {
  it('acepta el mismo valor', () => {
    expect(sameSecret('a1b2c3', 'a1b2c3')).toBe(true)
  })

  it('rechaza otro valor, también de otro largo o vacío', () => {
    expect(sameSecret('a1b2c4', 'a1b2c3')).toBe(false)
    expect(sameSecret('a1b2', 'a1b2c3')).toBe(false)
    expect(sameSecret('', 'a1b2c3')).toBe(false)
    expect(sameSecret(null, 'a1b2c3')).toBe(false)
    expect(sameSecret(undefined, 'a1b2c3')).toBe(false)
  })
})
