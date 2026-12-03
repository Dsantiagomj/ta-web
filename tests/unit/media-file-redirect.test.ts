import { NextRequest } from 'next/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { mediaFileRedirect } from '@/lib/media/file-redirect'
import { proxy } from '@/proxy'

// Con MEDIA_BASE_URL las imágenes salen del dominio de R2 y Payload deja de servir
// /api/media/file/<nombre>. Las páginas ya guardadas y los enlaces de fuera siguen pidiendo esa
// dirección: el proxy la manda al archivo en R2 sin tocar Payload ni la base.

const BASE = 'https://media.example.com'

describe('mediaFileRedirect', () => {
  it('sin MEDIA_BASE_URL no redirige: Payload sirve el archivo', () => {
    expect(mediaFileRedirect('/api/media/file/icono.webp', {})).toBeNull()
    expect(mediaFileRedirect('/api/media/file/icono.webp', { MEDIA_BASE_URL: '  ' })).toBeNull()
  })

  it('manda el archivo al dominio de R2, con el mismo nombre', () => {
    expect(
      mediaFileRedirect('/api/media/file/item-23003-128x128.webp', { MEDIA_BASE_URL: BASE }),
    ).toBe(`${BASE}/item-23003-128x128.webp`)
  })

  it('quita la barra final de MEDIA_BASE_URL', () => {
    expect(mediaFileRedirect('/api/media/file/a.avif', { MEDIA_BASE_URL: `${BASE}/` })).toBe(
      `${BASE}/a.avif`,
    )
  })

  it('conserva los espacios y las tildes del nombre, codificados una sola vez', () => {
    expect(
      mediaFileRedirect('/api/media/file/Captura%20de%20pantalla%20n%C3%BAm-800x478.avif', {
        MEDIA_BASE_URL: BASE,
      }),
    ).toBe(`${BASE}/Captura%20de%20pantalla%20n%C3%BAm-800x478.avif`)
  })

  it('no toca otras rutas de la API ni la carpeta sin nombre de archivo', () => {
    const env = { MEDIA_BASE_URL: BASE }
    expect(mediaFileRedirect('/api/media', env)).toBeNull()
    expect(mediaFileRedirect('/api/media/file/', env)).toBeNull()
    expect(mediaFileRedirect('/api/media/123', env)).toBeNull()
    expect(mediaFileRedirect('/api/health', env)).toBeNull()
  })

  it('un nombre mal codificado no redirige', () => {
    expect(mediaFileRedirect('/api/media/file/%E0%A4%A', { MEDIA_BASE_URL: BASE })).toBeNull()
  })
})

describe('proxy y los archivos de media', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  const request = (path: string, method = 'GET') =>
    new NextRequest(`http://localhost:3000${path}`, { method })

  it('con MEDIA_BASE_URL responde 301 al archivo en R2, sin la query', async () => {
    vi.stubEnv('MEDIA_BASE_URL', BASE)
    const response = await proxy(request('/api/media/file/icono.webp?v=1'))

    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe(`${BASE}/icono.webp`)
  })

  it('sin MEDIA_BASE_URL la petición sigue a Payload', async () => {
    vi.stubEnv('MEDIA_BASE_URL', '')
    const response = await proxy(request('/api/media/file/icono.webp'))

    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBeNull()
  })

  it('solo redirige las lecturas: el panel sigue borrando y subiendo por la API', async () => {
    vi.stubEnv('MEDIA_BASE_URL', BASE)
    const response = await proxy(request('/api/media/file/icono.webp', 'DELETE'))

    expect(response.status).toBe(200)
  })
})
