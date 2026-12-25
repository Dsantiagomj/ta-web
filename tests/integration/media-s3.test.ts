import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import type { Payload } from 'payload'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { mediaObjectKey } from '@/lib/media/storage'
import type { Media } from '@/payload-types'

// Las demás pruebas guardan en disco. Esta sube por la API de S3 a un bucket de mentira, para
// que una versión nueva de Payload o de su adaptador no rompa la subida a R2 sin avisar.
const BUCKET = 'prueba'
const PUBLIC_URL = 'https://media.prueba.test'

type Stored = { body: Buffer; type: string | undefined }

function fakeBucket(objects: Map<string, Stored>): Server {
  return createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://local')
    const key = decodeURIComponent(pathname).replace(`/${BUCKET}/`, '')
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk as Buffer)
    if (request.method === 'PUT') {
      objects.set(key, { body: Buffer.concat(chunks), type: request.headers['content-type'] })
      return response.writeHead(200, { ETag: '"prueba"' }).end()
    }
    if (request.method === 'DELETE') {
      objects.delete(key)
      return response.writeHead(204).end()
    }
    return response.writeHead(404).end()
  })
}

describe('media en un bucket S3', () => {
  const objects = new Map<string, Stored>()
  const server = fakeBucket(objects)
  let payload: Payload

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo
    Object.assign(process.env, {
      // Con el bucket en el host (virtual-hosted), el SDK pediría prueba.127.0.0.1: con una IP
      // usa la ruta, igual que se lee arriba.
      S3_ENDPOINT: `http://127.0.0.1:${port}`,
      S3_BUCKET: BUCKET,
      S3_ACCESS_KEY_ID: 'prueba',
      S3_SECRET_ACCESS_KEY: 'prueba',
      MEDIA_BASE_URL: PUBLIC_URL,
    })
    // La configuración lee el entorno al cargarse: se importa con el bucket ya puesto.
    payload = await (await import('./payload')).startPayload()
  })

  afterAll(async () => {
    await payload?.destroy()
    await new Promise((resolve) => server.close(resolve))
  })

  it('sube el original y sus variantes, los sirve desde el CDN y los borra', async () => {
    const data = await sharp({
      create: { width: 900, height: 500, channels: 3, background: { r: 40, g: 90, b: 140 } },
    })
      .png()
      .toBuffer()
    const media: Media = await payload.create({
      collection: 'media',
      data: { alt: 'Prueba' },
      file: { data, mimetype: 'image/png', name: 'captura-s3.png', size: data.length },
    })

    const key = mediaObjectKey(media as Parameters<typeof mediaObjectKey>[0])
    expect(objects.get(key)?.body.equals(data)).toBe(true)
    expect(objects.get(key)?.type).toBe('image/png')
    expect(media.url).toBe(`${PUBLIC_URL}/${key}`)

    const variants = Object.values(media.sizes ?? {}).filter((size) => size?.filename)
    expect(variants.length).toBeGreaterThan(0)
    for (const { filename, url } of variants) {
      const variantKey = mediaObjectKey({ ...media, filename: filename! })
      expect(objects.get(variantKey)?.body.length).toBeGreaterThan(0)
      expect(url).toBe(`${PUBLIC_URL}/${variantKey}`)
    }
    expect(objects.size).toBe(variants.length + 1)

    await payload.delete({ collection: 'media', id: media.id })
    expect(objects.size).toBe(0)
  })
})
