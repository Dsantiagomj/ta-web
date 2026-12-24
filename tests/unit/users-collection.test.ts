import { afterEach, describe, expect, it, vi } from 'vitest'

import { Users } from '@/collections/Users'
import { panelStrings } from '@/lib/admin/strings'

// El panel de dev es público desde 2026-11-05: el inicio de sesión de Payload es la única
// barrera, así que bloquea la cuenta tras varios intentos fallidos.
afterEach(() => vi.unstubAllEnvs())

describe('colección users', () => {
  it('bloquea la cuenta 10 minutos tras 5 intentos fallidos de inicio de sesión', () => {
    expect(Users.auth).toMatchObject({ maxLoginAttempts: 5, lockTime: 10 * 60 * 1000 })
  })

  it('el permiso de moderar nombra el tablero y los intercambios solo si están encendidos', () => {
    const field = Users.fields.find((one) => 'name' in one && one.name === 'moderateComments')
    const text = () =>
      (field as { admin: { description: (args: unknown) => string } }).admin.description({})
    vi.stubEnv('MEMBERS_ENABLED', '1')
    vi.stubEnv('BOARD_ENABLED', '')
    vi.stubEnv('TRADES_ENABLED', '')
    expect(text()).toBe(panelStrings.users.moderateCommentsDescription)
    vi.stubEnv('BOARD_ENABLED', '1')
    expect(text()).toBe(panelStrings.users.moderateBoardDescription)
    vi.stubEnv('TRADES_ENABLED', '1')
    expect(text()).toBe(panelStrings.users.moderateTradesDescription)
  })
})
