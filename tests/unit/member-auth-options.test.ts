import type { BetterAuthOptions } from 'better-auth'
import { describe, expect, it } from 'vitest'

import { membersEnabled } from '@/lib/members/flags'
import { memberAuthOptions } from '@/lib/members/auth'

// Las opciones de Better Auth que no dependen de la base: de dónde salen el secreto y el
// origen, qué cabecera da la IP del visitante y qué pasa si falta el secreto en producción.
describe('memberAuthOptions', () => {
  const secret = 'a'.repeat(32)

  it('toma el origen de BETTER_AUTH_URL y, si falta, de NEXT_PUBLIC_SITE_URL', () => {
    expect(
      memberAuthOptions({ BETTER_AUTH_SECRET: secret, BETTER_AUTH_URL: 'https://a.test' }).baseURL,
    ).toBe('https://a.test')
    expect(
      memberAuthOptions({ BETTER_AUTH_SECRET: secret, NEXT_PUBLIC_SITE_URL: 'https://b.test' })
        .baseURL,
    ).toBe('https://b.test')
  })

  it('lee la IP del visitante solo de cf-connecting-ip', () => {
    const options = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    expect(options.advanced?.ipAddress?.ipAddressHeaders).toEqual(['cf-connecting-ip'])
  })

  it('comprueba Origin y CSRF en todos los entornos, también en pruebas', () => {
    const { advanced } = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    expect(advanced).toMatchObject({ disableOriginCheck: false, disableCSRFCheck: false })
  })

  it('en producción falla sin secreto o con uno de menos de 32 caracteres', () => {
    expect(() => memberAuthOptions({ NODE_ENV: 'production' })).toThrow(/BETTER_AUTH_SECRET/)
    expect(() =>
      memberAuthOptions({ NODE_ENV: 'production', BETTER_AUTH_SECRET: 'corto' }),
    ).toThrow(/BETTER_AUTH_SECRET/)
    expect(memberAuthOptions({ NODE_ENV: 'production', BETTER_AUTH_SECRET: secret }).secret).toBe(
      secret,
    )
  })

  it('no activa ningún método de entrada todavía', () => {
    const options: BetterAuthOptions = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    expect(options.emailAndPassword?.enabled ?? false).toBe(false)
    expect(options.socialProviders ?? {}).toEqual({})
  })
})

describe('membersEnabled', () => {
  it('solo con MEMBERS_ENABLED=1', () => {
    expect(membersEnabled({})).toBe(false)
    expect(membersEnabled({ MEMBERS_ENABLED: '0' })).toBe(false)
    expect(membersEnabled({ MEMBERS_ENABLED: 'true' })).toBe(false)
    expect(membersEnabled({ MEMBERS_ENABLED: '1' })).toBe(true)
    expect(membersEnabled({ MEMBERS_ENABLED: ' 1 ' })).toBe(true)
  })
})
