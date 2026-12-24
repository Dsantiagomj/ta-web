import { describe, expect, it } from 'vitest'

import { readJsonBody, type JsonBodyRules } from '@/lib/http/json'
import { originIsOurs } from '@/lib/http/origin'
import { reply } from '@/lib/http/reply'

const read = async (body: string | null, rules: Partial<JsonBodyRules> = {}, type?: string) => {
  const result = await readJsonBody(
    new Request('https://torrentearcano.com/x', {
      method: 'POST',
      headers: { 'content-type': type ?? 'application/json; charset=utf-8' },
      body,
    }),
    { maxBytes: 20, ...rules },
  )
  if (!(result instanceof Response)) return result
  return [result.status, await result.text()]
}

describe('readJsonBody', () => {
  it('devuelve el objeto, con cualquier clave si la ruta no dice cuáles', async () => {
    expect(await read('{"a":1}')).toEqual({ a: 1 })
    expect(await read('{"a":1}', { keys: ['a', 'b'] })).toEqual({ a: 1 })
    expect(await read('{"a":1}', {}, 'APPLICATION/JSON')).toEqual({ a: 1 })
  })

  it.each([
    ['otro tipo', '{}', 'text/plain', [415, '']],
    ['demasiado grande', `{"a":"${'x'.repeat(20)}"}`, undefined, [413, '{"error":"too_large"}']],
    ['sin cuerpo', null, undefined, [400, '{"error":"invalid_json"}']],
    ['JSON roto', '{', undefined, [400, '{"error":"invalid_json"}']],
    ['una lista', '[]', undefined, [400, '{"error":"invalid_body"}']],
    ['null', 'null', undefined, [400, '{"error":"invalid_body"}']],
    ['una clave de más', '{"b":1}', undefined, [400, '{"error":"invalid_body"}']],
  ])('%s', async (_name, body, type, expected) => {
    expect(await read(body, { keys: ['a'] }, type)).toEqual(expected)
  })

  it('una ruta puede usar un solo código para los 400', async () => {
    const rules = { keys: ['a'], error: 'bad_request' }
    for (const body of ['{', '[]', '{"b":1}']) {
      expect(await read(body, rules)).toEqual([400, '{"error":"bad_request"}'])
    }
  })

  it('con el cuerpo opcional, sin él es un objeto vacío y el tipo no se mira', async () => {
    const optional = { optional: true }
    expect(await read(null, optional, 'text/plain')).toEqual({})
    expect(await read('  ', optional)).toEqual({})
    expect(await read('{', optional)).toEqual([400, '{"error":"invalid_json"}'])
  })
})

describe('originIsOurs', () => {
  const env = { BETTER_AUTH_URL: 'https://torrentearcano.com' }
  const from = (origin?: string, url = 'http://10.0.0.1:3000/x') =>
    new Request(url, { method: 'POST', headers: origin ? { origin } : {} })

  it('solo vale el Origin del sitio, no el de la dirección interna', () => {
    expect(originIsOurs(from('https://torrentearcano.com'), env)).toBe(true)
    expect(originIsOurs(from('http://10.0.0.1:3000'), env)).toBe(false)
    expect(originIsOurs(from('https://torrentearcano.com.otro.test'), env)).toBe(false)
    expect(originIsOurs(from('null'), env)).toBe(false)
    expect(originIsOurs(from(), env)).toBe(false)
  })

  it('sin dirección configurada, vale el de la petición', () => {
    expect(originIsOurs(from('http://10.0.0.1:3000'), {})).toBe(true)
    expect(originIsOurs(from('https://otro.test'), {})).toBe(false)
  })
})

describe('reply', () => {
  it('nunca se guarda en una caché, salvo que la ruta diga otra cosa', async () => {
    const empty = reply(204)
    expect([empty.status, empty.body]).toEqual([204, null])
    expect(Object.fromEntries(empty.headers)).toEqual({ 'cache-control': 'private, no-store' })

    const cached = reply(200, { a: 1 }, { 'Cache-Control': 'public', 'Retry-After': '60' })
    expect(await cached.json()).toEqual({ a: 1 })
    expect(Object.fromEntries(cached.headers)).toEqual({
      'cache-control': 'public',
      'content-type': 'application/json',
      'retry-after': '60',
    })
  })
})
