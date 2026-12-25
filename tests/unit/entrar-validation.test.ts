import { describe, expect, it } from 'vitest'

import { entrarStrings as s } from '@/components/members/entrar/entrar-strings'
import {
  configuredProviders,
  lastMethodOf,
  noticeOf,
  parseNext,
  turnstileSiteKey,
} from '@/components/members/entrar/entrar-server'
import {
  currentPasswordError,
  emailError,
  meetsLength,
  newPasswordError,
  repeatError,
  splitLead,
} from '@/components/members/entrar/validation'
import { authStrings } from '@/lib/members/client/auth-strings'

// UX-3: lo que las pantallas de /entrar comprueban antes de pedir nada al servidor, y lo que
// el servidor decide por ellas (proveedores, clave de Turnstile, a dónde volver).
describe('emailError', () => {
  it('pide el correo, no acepta lo que no lo parece y deja pasar uno bueno con espacios', () => {
    expect(emailError('')).toBe(s.errors.emailRequired)
    expect(emailError('   ')).toBe(s.errors.emailRequired)
    for (const bad of ['ana', 'ana@', 'ana@ejemplo', '@ejemplo.com', 'a na@ejemplo.com']) {
      expect(emailError(bad), bad).toBe(authStrings.invalidEmail)
    }
    expect(emailError(' ana@ejemplo.com ')).toBeUndefined()
    expect(emailError('ana+beta@sub.ejemplo.co')).toBeUndefined()
  })
})

describe('contraseñas', () => {
  it('al entrar solo se pide algo: una cuenta de antes puede tener una clave corta', () => {
    expect(currentPasswordError('')).toBe(s.errors.passwordRequired)
    expect(currentPasswordError('corta')).toBeUndefined()
  })

  it('la nueva pide 10 caracteres, como el servidor (minPasswordLength)', () => {
    expect(newPasswordError('')).toBe(s.errors.passwordRequired)
    expect(newPasswordError('a'.repeat(9))).toBe(s.errors.passwordShort)
    expect(newPasswordError('a'.repeat(10))).toBeUndefined()
    expect(meetsLength('a'.repeat(9))).toBe(false)
    expect(meetsLength('a'.repeat(10))).toBe(true)
  })

  it('repetirla: pide la segunda y dice cuando no coincide', () => {
    expect(repeatError('una-clave-larga', '')).toBe(s.errors.repeatRequired)
    expect(repeatError('una-clave-larga', 'otra-clave-larga')).toBe(s.errors.repeatMismatch)
    expect(repeatError('una-clave-larga', 'una-clave-larga')).toBeUndefined()
  })
})

describe('splitLead', () => {
  it('la primera frase va en negrita y el resto es lo que se puede probar', () => {
    expect(splitLead(authStrings.invalidCredentials)).toEqual({
      lead: 'No hemos podido entrar.',
      rest: 'El correo o la contraseña no coinciden; revísalos e inténtalo otra vez.',
    })
    expect(splitLead('Una sola frase.')).toEqual({ lead: 'Una sola frase.', rest: '' })
    expect(splitLead('Sin punto final')).toEqual({ lead: 'Sin punto final', rest: '' })
  })
})

describe('mensajes de error de /api/auth', () => {
  it('el rechazo de términos tiene su texto, sin cifras y sin tecnicismos', () => {
    expect(authStrings.termsNotAccepted).toMatch(/términos y la política de privacidad/)
    expect(authStrings.betaSuffix).toMatch(/beta cerrada/)
  })
})

describe('decisiones del servidor', () => {
  it('parseNext: solo una ruta del sitio; sin ella, /cuenta y sin `hasNext`', () => {
    expect(parseNext('/cuenta/perfil')).toEqual({
      next: '/cuenta/perfil',
      hasNext: true,
      raw: '/cuenta/perfil',
    })
    for (const bad of [
      undefined,
      '',
      '//otro.example',
      'https://otro.example',
      '/entrar',
      '/\\x',
    ]) {
      expect(parseNext(bad).next, String(bad)).toBe('/cuenta')
      expect(parseNext(bad).hasNext, String(bad)).toBe(false)
    }
    expect(parseNext(['/premium', '/otra']).next).toBe('/premium')
  })

  it('noticeOf: el aviso que la URL pide al llegar a /entrar', () => {
    // Sin nada que contar no hay aviso, tampoco al venir de una página protegida: el título
    // «Entrar» ya lo dice.
    expect(noticeOf(undefined, undefined)).toBeNull()
    expect(noticeOf('1', undefined)).toBe('verified')
    expect(noticeOf(undefined, 'BETA_CLOSED')).toBe('beta')
    expect(noticeOf(undefined, 'DEVICE_SIGN_UP_LIMIT')).toBe('device')
    expect(noticeOf(undefined, 'MEMBER_BLOCKED')).toBe('blocked')
    expect(noticeOf(undefined, 'INVALID_TOKEN')).toBe('link')
    expect(noticeOf(undefined, 'TOKEN_EXPIRED')).toBe('link')
    // El correo del proveedor ya es de un miembro con otra forma de entrar (social.ts,
    // allowAccountCreate): solo Google se enlaza solo.
    expect(noticeOf(undefined, 'unable_to_link_account')).toBe('linked')
    // Una cuenta de Discord sin correo (solo teléfono): ahí sí hay algo que la persona puede hacer.
    expect(noticeOf(undefined, 'email_not_found')).toBe('noEmail')
    expect(noticeOf(undefined, 'account_not_linked')).toBe('provider')
    expect(noticeOf(undefined, 'access_denied')).toBe('provider')
  })

  it('lastMethodOf: el último método solo si es uno que la pantalla dibuja', () => {
    const both = ['google', 'discord'] as const
    expect(lastMethodOf('google', both)).toBe('google')
    expect(lastMethodOf('discord', both)).toBe('discord')
    expect(lastMethodOf('email', [])).toBe('email')
    // Un proveedor apagado en este entorno no tiene botón que marcar.
    expect(lastMethodOf('google', ['discord'])).toBeNull()
    for (const bad of [undefined, '', 'passkey', 'GOOGLE', 'google ', '<b>']) {
      expect(lastMethodOf(bad, both), String(bad)).toBeNull()
    }
  })

  it('solo hay botón de un proveedor con su id y su secreto', () => {
    expect(configuredProviders({})).toEqual([])
    expect(configuredProviders({ GOOGLE_CLIENT_ID: 'a' })).toEqual([])
    expect(configuredProviders({ GOOGLE_CLIENT_ID: 'a', GOOGLE_CLIENT_SECRET: 'b' })).toEqual([
      'google',
    ])
    expect(
      configuredProviders({
        DISCORD_CLIENT_ID: 'c',
        DISCORD_CLIENT_SECRET: 'd',
        GOOGLE_CLIENT_ID: 'a',
        GOOGLE_CLIENT_SECRET: 'b',
      }),
    ).toEqual(['google', 'discord'])
  })

  it('la clave de Turnstile sale del entorno del proceso y vacía es ninguna', () => {
    expect(turnstileSiteKey({})).toBeUndefined()
    expect(turnstileSiteKey({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: '  ' })).toBeUndefined()
    expect(turnstileSiteKey({ NEXT_PUBLIC_TURNSTILE_SITE_KEY: ' 1x00AA ' })).toBe('1x00AA')
  })
})
