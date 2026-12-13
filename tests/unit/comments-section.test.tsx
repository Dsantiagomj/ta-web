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

  it('en la beta la sección va oculta y sin entrada: solo la abre la isla a un tester con sesión', () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    vi.stubEnv('MEMBERS_BETA', '1')
    const markup = renderToStaticMarkup(<CommentsSection guideId={42} />)
    expect(markup).toMatch(/<section[^>]*id="comentarios"[^>]*hidden/)
    expect(markup).toContain('data-comments="42"')
    expect(markup).not.toContain('Entrar')
    expect(markup).not.toContain('/entrar')
  })

  it('abierta a todos la sección no va oculta', () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    vi.stubEnv('MEMBERS_BETA', '')
    vi.stubEnv('MEMBERS_BETA_EMAILS', '')
    expect(renderToStaticMarkup(<CommentsSection guideId={42} />)).not.toMatch(
      /<section[^>]*hidden/,
    )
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

describe('revealForMember (beta)', () => {
  const section = () => ({ hidden: true })
  const me =
    (body: unknown, ok = true) =>
    async () =>
      ({ ok, json: async () => body }) as Response

  it('con sesión abre la sección y dice que hay que cargar la isla', async () => {
    const { revealForMember } = await import('@/components/game/comments/beta-reveal')
    const target = section()
    expect(await revealForMember(target, me({ signedIn: true }))).toBe(true)
    expect(target.hidden).toBe(false)
  })

  it('sin sesión, con un error o sin red la sección sigue oculta', async () => {
    const { revealForMember } = await import('@/components/game/comments/beta-reveal')
    for (const fetcher of [
      me({ signedIn: false }),
      me(null, false),
      async () => {
        throw new Error('offline')
      },
    ]) {
      const target = section()
      expect(await revealForMember(target, fetcher)).toBe(false)
      expect(target.hidden).toBe(true)
    }
  })
})
