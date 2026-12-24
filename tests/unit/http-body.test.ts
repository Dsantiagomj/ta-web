import { describe, expect, it } from 'vitest'

import { readBytesLimited, readTextLimited } from '@/lib/http/body'

const post = (body: BodyInit | null, headers: Record<string, string> = {}) =>
  new Request('https://torrentearcano.com/x', {
    method: 'POST',
    headers,
    body,
    duplex: 'half',
  } as RequestInit)

describe('readTextLimited', () => {
  it('devuelve el texto entero si cabe, multibyte incluido', async () => {
    expect(await readTextLimited(post('señal ñ'), 100)).toBe('señal ñ')
    expect(await readTextLimited(post(null), 100)).toBe('')
  })

  it('cuenta bytes, no caracteres: justo en el tope pasa, un byte más no', async () => {
    expect(await readTextLimited(post('ñ'.repeat(5)), 10)).toBe('ñ'.repeat(5))
    expect(await readTextLimited(post('ñ'.repeat(5) + 'a'), 10)).toBeNull()
  })

  it('quita el BOM inicial, como request.text()', async () => {
    expect(await readTextLimited(post('\uFEFF{"a":1}'), 100)).toBe('{"a":1}')
  })

  it('un Content-Length mayor que el tope se rechaza sin leer', async () => {
    expect(await readTextLimited(post('corto', { 'content-length': '999' }), 10)).toBeNull()
  })
})

describe('readBytesLimited', () => {
  it('devuelve los bytes tal cual, la marca BOM incluida', async () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0, 255])
    expect(await readBytesLimited(post(bytes), 5)).toEqual(Buffer.from(bytes))
    expect(await readBytesLimited(post(null), 5)).toEqual(Buffer.alloc(0))
    expect(await readBytesLimited(post(bytes), 4)).toBeNull()
  })

  it('si no puede cortar la subida, sigue siendo «demasiado grande»', async () => {
    const body = new ReadableStream({
      start: (controller) => controller.enqueue(new Uint8Array(11)),
      cancel: () => Promise.reject(new Error('la conexión ya no está')),
    })
    expect(await readBytesLimited(post(body), 10)).toBeNull()
  })
})
