import type { BetterAuthOptions } from 'better-auth'
import { describe, expect, it } from 'vitest'

import { membersEnabled } from '@/lib/members/flags'
import { PER_EMAIL_LIMITS, memberAuthOptions, memberAuthPlugins } from '@/lib/members/auth'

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

  it('activa correo y clave: mínimo 10 caracteres, correo verificado y sin entrar al registrarse', () => {
    const options: BetterAuthOptions = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    expect(options.emailAndPassword).toMatchObject({
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 10,
      autoSignIn: false,
      revokeSessionsOnPasswordReset: true,
    })
    expect(options.emailVerification).toMatchObject({ sendOnSignUp: true, sendOnSignIn: true })
    expect(options.socialProviders ?? {}).toEqual({})
  })

  it('cambiar de correo pide primero el buzón de ahora y solo después el nuevo (S2)', () => {
    const { user } = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    expect(user.changeEmail.enabled).toBe(true)
    // Con este aviso, Better Auth manda el primer enlace al correo ACTUAL y el del correo nuevo
    // solo sale al abrirlo: quien solo tiene la sesión no puede mover la cuenta a otro correo.
    expect(user.changeEmail.sendChangeEmailConfirmation).toBeTypeOf('function')
    expect(user.changeEmail).not.toHaveProperty('updateEmailWithoutVerification')
  })

  it('pedir un cambio de correo cuenta contra el límite por IP de los correos', () => {
    const { rateLimit } = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    expect(rateLimit.customRules['/change-email']).toEqual({ window: 60 * 60, max: 10 })
  })

  it('los límites de uso van a la tabla member_rate_limit, encendidos en todos los entornos', () => {
    const { rateLimit } = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    expect(rateLimit).toMatchObject({
      enabled: true,
      storage: 'database',
      modelName: 'member_rate_limit',
    })
    expect(rateLimit.customRules['/sign-in/email']).toEqual({ window: 60, max: 5 })
    expect(rateLimit.customRules['/sign-up/email']).toEqual({ window: 10 * 60, max: 3 })
  })

  it('los correos salen después de responder: el tiempo no delata si la cuenta existe', () => {
    const { advanced } = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    expect(advanced.backgroundTasks?.handler).toBeTypeOf('function')
  })

  it('los contadores por correo duran lo que su ventana: Better Auth no los borra antes', () => {
    // Better Auth borra las filas de member_rate_limit más viejas que la ventana más larga de
    // `customRules`; si fuera más corta que la de un límite por correo, el contador se
    // reiniciaría antes de tiempo.
    const { rateLimit } = memberAuthOptions({ BETTER_AUTH_SECRET: secret })
    const windows = Object.values(rateLimit.customRules).map((rule) => rule.window)
    for (const limit of Object.values(PER_EMAIL_LIMITS)) {
      expect(Math.max(...windows)).toBeGreaterThanOrEqual(limit.window)
    }
  })

  it('las cookies auxiliares de Better Auth entran en la familia ta-', () => {
    const { cookies } = memberAuthOptions({ BETTER_AUTH_SECRET: secret }).advanced
    expect(cookies.session_token.name).toBe('ta-session')
    expect(cookies.session_data.name).toBe('ta-session-data')
    expect(cookies.dont_remember.name).toBe('ta-dont-remember')
  })
})

describe('verificación de correo', () => {
  it('el enlace del correo abre la sesión; registrarse sigue sin abrirla', () => {
    const options = memberAuthOptions({})
    expect(options.emailVerification.autoSignInAfterVerification).toBe(true)
    expect(options.emailAndPassword.autoSignIn).toBe(false)
    expect(options.emailAndPassword.requireEmailVerification).toBe(true)
  })
})

describe('memberAuthPlugins', () => {
  const secret = 'a'.repeat(32)
  const ids = (env: Record<string, string>) => memberAuthPlugins(env).map((plugin) => plugin.id)

  it('lleva los términos, la beta, la comprobación de claves filtradas, los límites por correo y Turnstile', () => {
    // Los términos van antes que la beta: el 400 de un registro sin casilla es el mismo para
    // un correo de la lista y uno de fuera.
    expect(ids({ BETTER_AUTH_SECRET: secret, TURNSTILE_SECRET_KEY: 'x' })).toEqual([
      'member-terms',
      'member-name',
      'member-beta',
      'member-blocks',
      'have-i-been-pwned',
      'captcha',
      'member-email-limit',
      'last-login-method',
    ])
  })

  it('los frenos del registro que leen la base van después del nombre y antes que la beta', () => {
    const guard = (id: string) => ({ id })
    expect(
      memberAuthPlugins({ BETTER_AUTH_SECRET: secret }, undefined, [
        guard('member-sign-up-cap'),
        guard('member-devices'),
      ])
        .map((plugin) => plugin.id)
        .slice(0, 5),
    ).toEqual([
      'member-terms',
      'member-name',
      'member-sign-up-cap',
      'member-devices',
      'member-beta',
    ])
  })

  it('el último método de entrada va en ta-last-method, legible por la página, durante un año', () => {
    const plugin = memberAuthPlugins({ BETTER_AUTH_SECRET: secret }).find(
      (p) => p.id === 'last-login-method',
    )
    expect(plugin?.options).toMatchObject({ cookieName: 'ta-last-method', maxAge: 31_536_000 })
    // Sin columna nueva: el método vive solo en el navegador.
    expect(plugin?.options).not.toHaveProperty('storeInDatabase', true)
  })

  it('Turnstile cubre el registro, la petición de reinicio y el reenvío de la verificación, y nada más', () => {
    const captcha = memberAuthPlugins({ TURNSTILE_SECRET_KEY: 'x' }).find(
      (plugin) => plugin.id === 'captcha',
    )
    expect(captcha?.options).toMatchObject({
      provider: 'cloudflare-turnstile',
      secretKey: 'x',
      endpoints: ['/sign-up/email', '/request-password-reset', '/send-verification-email'],
    })
  })

  it('sin TURNSTILE_SECRET_KEY: en producción falla, fuera de ella no hay Turnstile', () => {
    expect(() => memberAuthPlugins({ NODE_ENV: 'production' })).toThrow(/TURNSTILE_SECRET_KEY/)
    expect(ids({ NODE_ENV: 'development' })).not.toContain('captcha')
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
