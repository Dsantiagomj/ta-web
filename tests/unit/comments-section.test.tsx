import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CommentsSection } from '@/components/game/comments/CommentsSection'

afterEach(() => vi.unstubAllEnvs())

describe('CommentsSection', () => {
  it('con las cuentas apagadas no pinta nada', () => {
    vi.stubEnv('MEMBERS_ENABLED', '')
    expect(renderToStaticMarkup(<CommentsSection guideId={42} />)).toBe('')
  })

  it('con las cuentas encendidas pinta el título, la frase y el punto de montaje con la guía', () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    const markup = renderToStaticMarkup(<CommentsSection guideId={42} />)
    expect(markup).toContain('id="comentarios"')
    expect(markup).toMatch(/<h2[^>]*>Comentarios<\/h2>/)
    expect(markup).toContain(
      'Trucos, dudas y cambios del parche. Lo que digas aquí lo ve todo el mundo.',
    )
    expect(markup).toContain('data-comments="42"')
    // Es HTML estático: la sección está vacía hasta que llega la isla.
    expect(markup).toMatch(/data-comments="42"[^>]*><\/div>/)
  })

  it('la sección se nombra con su título', () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    const markup = renderToStaticMarkup(<CommentsSection guideId={7} />)
    const labelled = /aria-labelledby="([^"]+)"/.exec(markup)?.[1]
    expect(labelled).toBeTruthy()
    expect(markup).toContain(`id="${labelled}"`)
  })
})

describe('CommentsIsland', () => {
  it('antes de que lleguen los comentarios solo dice que carga', async () => {
    const { CommentsIsland } = await import('@/components/game/comments/CommentsIsland')
    const markup = renderToStaticMarkup(<CommentsIsland guideId={1} />)
    expect(markup).toContain('Cargando comentarios…')
    expect(markup).toContain('aria-busy="true"')
    expect(markup).not.toContain('<textarea')
    expect(markup).not.toContain('Entrar')
  })
})
