import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import PlanificadorLayout from '@/app/(frontend)/planificador/layout'
import PlanificadorLoading from '@/app/(frontend)/planificador/loading'
import { AccountPanelSkeleton } from '@/components/ui/PageSkeletons'

const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('NOT_FOUND')
  }),
)
vi.mock('next/navigation', () => ({ notFound }))

// SA-08: mientras el servidor contesta, la pestaña de /cuenta y /planificador pintan su forma
// (DESIGN.md, Components: Skeleton) en lugar de dejar la página quieta.

describe('los esqueletos de carga', () => {
  it('la pestaña de /cuenta dice «Cargando…» una vez y sus bloques no se leen', () => {
    const html = renderToStaticMarkup(<AccountPanelSkeleton />)
    expect(html).toMatch(/^<div class="skel-page [^"]*" aria-busy="true">/)
    expect(html.match(/role="status"/g)).toHaveLength(1)
    expect(html).toContain('<p class="sr-only" role="status">Cargando…</p>')
    expect(html).toContain('<span class="skel ')
    expect(html).not.toMatch(/<span class="skel [^"]*"(?![^>]*aria-hidden="true")[^>]*>/)
  })

  it('/planificador es el main de la página, al que salta «Ir al contenido»', () => {
    const html = renderToStaticMarkup(<PlanificadorLoading />)
    expect(html).toMatch(/^<main id="contenido" class="skel-page [^"]*" aria-busy="true">/)
    expect(html).toContain('Cargando…')
  })
})

describe('la layout de /planificador', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('con las cuentas apagadas responde 404 antes del esqueleto', () => {
    vi.stubEnv('MEMBERS_ENABLED', '')
    expect(() => PlanificadorLayout({ children: <i /> })).toThrow('NOT_FOUND')
  })

  it('con las cuentas encendidas deja pasar la página', () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    expect(renderToStaticMarkup(PlanificadorLayout({ children: <i>plan</i> }))).toBe('<i>plan</i>')
  })
})
