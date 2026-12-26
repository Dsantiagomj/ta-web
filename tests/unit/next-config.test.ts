import { describe, expect, it } from 'vitest'

import nextConfig from '../../next.config'

describe('next.config', () => {
  it('no añade a las páginas las metas de traza de Sentry: no hay SDK de navegador', () => {
    expect(nextConfig.experimental?.clientTraceMetadata).toBeUndefined()
  })

  it('el panel puede guardar documentos de más de 1 MB: las checklists largas lo superan', () => {
    expect(nextConfig.experimental?.serverActions?.bodySizeLimit).toBe('10mb')
  })

  // Lo escrito en disco cuenta como memoria del contenedor (docs/agents/nextjs.md, Page storage).
  // Que no se escribe de verdad lo mira tests/e2e/cache-paginas.spec.ts.
  it('las páginas guardadas y la caché de datos viven en memoria, comprimidas y con un tope', async () => {
    expect(nextConfig.experimental?.isrFlushToDisk).toBe(false)
    const handler = (await import(nextConfig.cacheHandler!)) as { default: { name: string } }
    expect(handler.default.name).toBe('CompressedCache')
    // El sitio entero comprimido, con margen, y lejos de lo que pesa el proceso.
    const limit = nextConfig.cacheMaxMemorySize ?? 0
    expect(limit).toBeGreaterThanOrEqual(128 * 1024 * 1024)
    expect(limit).toBeLessThanOrEqual(256 * 1024 * 1024)
  })
})
