import { describe, expect, it, vi } from 'vitest'

import { closedByDeviceLimit } from '@/components/members/entrar/entrar-server'
import { SESSION_EXPIRES_IN_SECONDS } from '@/lib/members/auth'
import {
  CLOSED_BY_DEVICE_LIMIT,
  CLOSED_SESSION_KEEP_MS,
  hashSessionToken,
  sessionTokenFromCookies,
} from '@/lib/members/closed-sessions'

// LOCK-4 (S21): /entrar lee el token de la cookie de sesión que el navegador aún guarda y
// pregunta si el límite de dispositivos la cerró.
describe('sessionTokenFromCookies', () => {
  it('saca el token de la cookie firmada, con o sin el prefijo __Secure-', () => {
    expect(sessionTokenFromCookies('ta-session=abc123.firma')).toBe('abc123')
    expect(sessionTokenFromCookies('otra=1; __Secure-ta-session=abc123.fi%2Bma%3D; x=2')).toBe(
      'abc123',
    )
  })

  it('sin cookie de sesión, o vacía, no hay token', () => {
    expect(sessionTokenFromCookies(null)).toBeNull()
    expect(sessionTokenFromCookies('')).toBeNull()
    expect(sessionTokenFromCookies('ta-session-data=abc.def; ta-last-method=email')).toBeNull()
    expect(sessionTokenFromCookies('ta-session=')).toBeNull()
    expect(sessionTokenFromCookies('ta-session=.firma')).toBeNull()
    expect(sessionTokenFromCookies('ta-session')).toBeNull()
    // Otra cookie que solo termina igual no cuenta.
    expect(sessionTokenFromCookies('xta-session=abc.firma')).toBeNull()
  })

  it('una cookie __Secure- vacía no tapa la de sin prefijo; sin firma también vale', () => {
    expect(sessionTokenFromCookies('__Secure-ta-session=; ta-session=zz.q')).toBe('zz')
    expect(sessionTokenFromCookies('ta-session=abc')).toBe('abc')
  })
})

describe('hashSessionToken', () => {
  it('es un SHA-256 en hexadecimal: siempre el mismo y nunca el token', () => {
    const hash = hashSessionToken('abc123')
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hashSessionToken('abc123')).toBe(hash)
    expect(hashSessionToken('abc124')).not.toBe(hash)
  })
})

it('un cierre se recuerda lo mismo que dura una sesión: después la cookie ya caducó', () => {
  expect(CLOSED_SESSION_KEEP_MS).toBe(SESSION_EXPIRES_IN_SECONDS * 1000)
})

describe('closedByDeviceLimit', () => {
  it('avisa solo si la cookie es de una sesión que cerró el límite', async () => {
    const reasonOf = vi.fn(async (token: string) =>
      token === 'cerrada' ? CLOSED_BY_DEVICE_LIMIT : token === 'otra' ? 'otro-motivo' : null,
    )
    expect(await closedByDeviceLimit('ta-session=cerrada.f', { reasonOf })).toBe(true)
    expect(await closedByDeviceLimit('ta-session=otra.f', { reasonOf })).toBe(false)
    expect(await closedByDeviceLimit('ta-session=viva.f', { reasonOf })).toBe(false)
  })

  it('sin cookie de sesión no pregunta a la base', async () => {
    const reasonOf = vi.fn()
    expect(await closedByDeviceLimit(null, { reasonOf })).toBe(false)
    expect(reasonOf).not.toHaveBeenCalled()
  })

  it('si la base falla, /entrar sale sin aviso', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const reasonOf = vi.fn().mockRejectedValue(new Error('caída'))
    expect(await closedByDeviceLimit('ta-session=cerrada.f', { reasonOf })).toBe(false)
    expect(error).toHaveBeenCalledOnce()
    error.mockRestore()
  })
})
