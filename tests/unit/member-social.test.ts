import { describe, expect, it } from 'vitest'

import { memberAuthOptions } from '@/lib/members/auth'
import { allowUserCreate, memberSocialProviders } from '@/lib/members/social'

// AUTH-4 y AUTH-5: cada proveedor se registra solo con su id y su secreto; sin ellos la
// instancia arranca igual y el inicio de sesión con correo y clave no cambia.
describe('memberSocialProviders', () => {
  const google = { GOOGLE_CLIENT_ID: 'g-id', GOOGLE_CLIENT_SECRET: 'g-secret' }
  const discord = { DISCORD_CLIENT_ID: 'd-id', DISCORD_CLIENT_SECRET: 'd-secret' }

  it('sin variables no registra ninguno y no lanza', () => {
    expect(memberSocialProviders({})).toEqual({})
  })

  it('registra Google solo con id y secreto', () => {
    expect(Object.keys(memberSocialProviders(google))).toEqual(['google'])
    expect(memberSocialProviders({ GOOGLE_CLIENT_ID: 'g-id' })).toEqual({})
    expect(memberSocialProviders({ GOOGLE_CLIENT_SECRET: 'g-secret' })).toEqual({})
    expect(memberSocialProviders({ ...google, GOOGLE_CLIENT_SECRET: '  ' })).toEqual({})
  })

  it('registra Discord solo con id y secreto, con los permisos «identify email»', () => {
    const providers = memberSocialProviders(discord)
    expect(Object.keys(providers)).toEqual(['discord'])
    expect(providers.discord).toMatchObject({
      clientId: 'd-id',
      clientSecret: 'd-secret',
      disableDefaultScope: true,
      scope: ['identify', 'email'],
    })
    expect(memberSocialProviders({ DISCORD_CLIENT_ID: 'd-id' })).toEqual({})
  })

  it('ninguno abre sesión con el correo sin verificar', () => {
    const providers = memberSocialProviders({ ...google, ...discord })
    expect(providers.google).toMatchObject({ requireEmailVerification: true })
    expect(providers.discord).toMatchObject({ requireEmailVerification: true })
  })

  it('registra los dos a la vez y llegan a las opciones de Better Auth', () => {
    const options = memberAuthOptions({
      BETTER_AUTH_SECRET: 'a'.repeat(32),
      ...google,
      ...discord,
    })
    expect(Object.keys(options.socialProviders).sort()).toEqual(['discord', 'google'])
  })

  it('el enlace automático no tiene proveedores de confianza y exige el mismo correo', () => {
    const { account } = memberAuthOptions({ BETTER_AUTH_SECRET: 'a'.repeat(32) })
    expect(account.accountLinking).toMatchObject({ enabled: true, trustedProviders: [] })
    expect(account.accountLinking).not.toHaveProperty('allowDifferentEmails', true)
  })
})

describe('allowUserCreate', () => {
  const callback = { path: '/callback/discord' } as Parameters<typeof allowUserCreate>[1]
  const signUp = { path: '/sign-up/email' } as Parameters<typeof allowUserCreate>[1]

  it('un callback de OAuth solo crea miembros con el correo verificado', () => {
    expect(allowUserCreate({ emailVerified: false }, callback)).toBe(false)
    expect(allowUserCreate({ emailVerified: null }, callback)).toBe(false)
    expect(allowUserCreate({}, callback)).toBe(false)
    expect(allowUserCreate({ emailVerified: true }, callback)).toBe(true)
  })

  it('el registro con correo y clave, y la creación fuera de una petición, no cambian', () => {
    expect(allowUserCreate({ emailVerified: false }, signUp)).toBe(true)
    expect(allowUserCreate({ emailVerified: false }, null)).toBe(true)
  })
})
