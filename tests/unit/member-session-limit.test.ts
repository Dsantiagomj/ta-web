import { describe, expect, it } from 'vitest'

import { DEFAULT_FREE_SESSIONS, freeSessionLimit } from '@/lib/members/session-limit'

describe('freeSessionLimit (MEMBERS_FREE_SESSIONS)', () => {
  it('es 2 sin la variable o vacía', () => {
    expect(DEFAULT_FREE_SESSIONS).toBe(2)
    expect(freeSessionLimit({})).toBe(2)
    expect(freeSessionLimit({ MEMBERS_FREE_SESSIONS: '' })).toBe(2)
    expect(freeSessionLimit({ MEMBERS_FREE_SESSIONS: '  ' })).toBe(2)
  })

  it('acepta un entero de 1 en adelante', () => {
    expect(freeSessionLimit({ MEMBERS_FREE_SESSIONS: '1' })).toBe(1)
    expect(freeSessionLimit({ MEMBERS_FREE_SESSIONS: ' 3 ' })).toBe(3)
  })

  it('cualquier otra cosa deja 2: un error de teclado nunca saca a todos', () => {
    for (const value of ['0', '-1', '1.5', 'uno', '2x']) {
      expect(freeSessionLimit({ MEMBERS_FREE_SESSIONS: value })).toBe(2)
    }
  })
})
