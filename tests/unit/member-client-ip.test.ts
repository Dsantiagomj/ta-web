import { describe, expect, it } from 'vitest'

import {
  EDGE_HEADER,
  cameThroughEdge,
  edgeSecretFrom,
  withTrustedClientIp,
} from '@/lib/members/client-ip'

// La IP del visitante para los límites de uso de /api/auth (docs/legacy/security.md, «Spoofed
// client IP»). cf-connecting-ip solo vale si la petición pasó por Cloudflare, que lo demuestra
// añadiendo el secreto compartido en x-ta-edge. Si no, la IP es la que pone Railway en
// X-Real-IP, que el cliente no puede escribir.

const SECRET = 'a'.repeat(32)

function request(headers: Record<string, string>, init: RequestInit = {}) {
  return new Request('https://torrentearcano.com/api/auth/sign-in/email', { headers, ...init })
}

describe('withTrustedClientIp', () => {
  it('con el secreto correcto deja cf-connecting-ip y quita el secreto', () => {
    const out = withTrustedClientIp(
      request({ [EDGE_HEADER]: SECRET, 'cf-connecting-ip': '203.0.113.7', 'x-real-ip': '1.1.1.1' }),
      SECRET,
    )
    expect(out.headers.get('cf-connecting-ip')).toBe('203.0.113.7')
    expect(out.headers.has(EDGE_HEADER)).toBe(false)
  })

  it('sin el secreto, o con otro, cf-connecting-ip pasa a ser la IP de Railway', () => {
    for (const edge of [undefined, 'otro', `${SECRET}x`, '']) {
      const headers: Record<string, string> = {
        'cf-connecting-ip': '203.0.113.7',
        'x-real-ip': '198.51.100.9',
      }
      if (edge !== undefined) headers[EDGE_HEADER] = edge
      const out = withTrustedClientIp(request(headers), SECRET)
      expect(out.headers.get('cf-connecting-ip'), String(edge)).toBe('198.51.100.9')
      expect(out.headers.has(EDGE_HEADER)).toBe(false)
    }
  })

  it('sin secreto configurado nunca se fía de cf-connecting-ip', () => {
    const out = withTrustedClientIp(
      request({
        [EDGE_HEADER]: '',
        'cf-connecting-ip': '203.0.113.7',
        'x-real-ip': '198.51.100.9',
      }),
      undefined,
    )
    expect(out.headers.get('cf-connecting-ip')).toBe('198.51.100.9')
  })

  it('sin X-Real-IP tampoco queda un cf-connecting-ip escrito por el cliente', () => {
    const out = withTrustedClientIp(request({ 'cf-connecting-ip': '203.0.113.7' }), SECRET)
    expect(out.headers.has('cf-connecting-ip')).toBe(false)
  })

  it('conserva método, dirección, cuerpo y el resto de cabeceras', async () => {
    const out = withTrustedClientIp(
      request(
        { 'content-type': 'application/json', origin: 'https://torrentearcano.com' },
        { method: 'POST', body: JSON.stringify({ email: 'a@b.co' }) },
      ),
      SECRET,
    )
    expect(out.method).toBe('POST')
    expect(out.url).toBe('https://torrentearcano.com/api/auth/sign-in/email')
    expect(out.headers.get('origin')).toBe('https://torrentearcano.com')
    expect(await out.json()).toEqual({ email: 'a@b.co' })
  })
})

describe('edgeSecretFrom', () => {
  it('en producción exige EDGE_SECRET de 32 caracteres o más', () => {
    expect(() => edgeSecretFrom({ NODE_ENV: 'production' })).toThrow(/EDGE_SECRET/)
    expect(() => edgeSecretFrom({ NODE_ENV: 'production', EDGE_SECRET: 'corto' })).toThrow(
      /EDGE_SECRET/,
    )
    expect(edgeSecretFrom({ NODE_ENV: 'production', EDGE_SECRET: ` ${SECRET} ` })).toBe(SECRET)
  })

  it('fuera de producción puede faltar', () => {
    expect(edgeSecretFrom({ NODE_ENV: 'development' })).toBeUndefined()
    expect(edgeSecretFrom({ NODE_ENV: 'test', EDGE_SECRET: '  ' })).toBeUndefined()
  })
})

describe('cameThroughEdge', () => {
  const secret = 'e'.repeat(64)

  it('sin secreto configurado no hay nada que probar', () => {
    expect(cameThroughEdge(new Headers(), undefined)).toBe(true)
  })

  it('con secreto, solo la petición que lo trae en x-ta-edge pasó por Cloudflare', () => {
    expect(cameThroughEdge(new Headers({ [EDGE_HEADER]: secret }), secret)).toBe(true)
    expect(cameThroughEdge(new Headers({ [EDGE_HEADER]: 'otro' }), secret)).toBe(false)
    expect(cameThroughEdge(new Headers(), secret)).toBe(false)
  })
})
