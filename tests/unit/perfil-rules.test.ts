import { describe, expect, it } from 'vitest'

import {
  canUnlink,
  checkName,
  checkNewEmail,
  checkPasswords,
  errorText,
  hasPassword,
  linkReturnError,
  socialNames,
} from '@/components/members/perfil/perfil-rules'
import { perfilStrings as s } from '@/components/members/perfil/perfil-strings'
import { authStrings } from '@/lib/members/client/auth-strings'

// UX-3, Perfil (S1, S3, S4): las reglas puras de la pestaña, sin React.
describe('nombre visible', () => {
  it('recorta los espacios y acepta de 1 a 40 caracteres', () => {
    expect(checkName('  Mariana  ')).toEqual({ ok: true, value: 'Mariana' })
    expect(checkName('a'.repeat(40)).ok).toBe(true)
  })

  it('rechaza el nombre vacío o de solo espacios', () => {
    expect(checkName('   ')).toEqual({ ok: false, error: s.nameEmpty })
  })

  it('rechaza 41 caracteres y cuenta los emojis como uno', () => {
    expect(checkName('a'.repeat(41))).toEqual({ ok: false, error: s.nameTooLong })
    expect(checkName('🐉'.repeat(40)).ok).toBe(true)
  })
})

describe('correo nuevo', () => {
  it('rechaza lo que no parece un correo', () => {
    expect(checkNewEmail('mariana', 'a@b.co')).toEqual({
      ok: false,
      error: authStrings.invalidEmail,
    })
  })

  it('rechaza el correo de ahora aunque cambien las mayúsculas', () => {
    expect(checkNewEmail('Mariana@Ejemplo.test', 'mariana@ejemplo.test')).toEqual({
      ok: false,
      error: s.emailSame,
    })
  })

  it('acepta otro correo, recortado', () => {
    expect(checkNewEmail(' nueva@ejemplo.test ', 'mariana@ejemplo.test')).toEqual({
      ok: true,
      value: 'nueva@ejemplo.test',
    })
  })
})

describe('cambio de contraseña', () => {
  it('pide la actual, 10 caracteres en la nueva y que sea distinta', () => {
    expect(checkPasswords('', 'una-clave-larga-1')?.field).toBe('current')
    expect(checkPasswords('vieja', 'corta')?.field).toBe('next')
    expect(checkPasswords('una-clave-larga-1', 'una-clave-larga-1')?.error).toBe(
      s.passwordSameAsOld,
    )
    expect(checkPasswords('vieja', 'una-clave-larga-1')).toBeNull()
  })
})

describe('formas de entrar', () => {
  const credential = { id: '1', providerId: 'credential' }
  const google = { id: '2', providerId: 'google' }
  const discord = { id: '3', providerId: 'discord' }

  it('solo se puede desvincular si queda otra forma de entrar', () => {
    expect(canUnlink([google])).toBe(false)
    expect(canUnlink([credential])).toBe(false)
    expect(canUnlink([credential, google])).toBe(true)
    expect(canUnlink([google, discord])).toBe(true)
  })

  it('reconoce la contraseña y nombra los proveedores sociales', () => {
    expect(hasPassword([google])).toBe(false)
    expect(hasPassword([credential, google])).toBe(true)
    expect(socialNames([google, discord])).toBe('Google y Discord')
    expect(socialNames([discord])).toBe('Discord')
  })
})

describe('mensajes de error', () => {
  it('Perfil traduce la contraseña actual equivocada; el resto sale de /entrar', () => {
    expect(errorText('INVALID_PASSWORD', 400)).toBe(s.passwordCurrentWrong)
    expect(errorText('SESSION_NOT_FRESH', 403)).toBe(s.unlinkNotFresh)
    expect(errorText('PASSWORD_COMPROMISED', 400)).toBe(authStrings.passwordPwned)
    expect(errorText(undefined, 429)).toBe(authStrings.rateLimited)
    expect(errorText('NOPE', 500)).toBe(authStrings.generic)
  })

  it('la vuelta del proveedor con ?error= da un texto, y sin error ninguno', () => {
    expect(linkReturnError(undefined)).toBeNull()
    expect(linkReturnError('account_already_linked_to_different_user')).toBe(
      s.linkFailedReturn.account_already_linked_to_different_user,
    )
    expect(linkReturnError('algo_raro')).toBe(s.linkFailedGeneric)
  })
})
