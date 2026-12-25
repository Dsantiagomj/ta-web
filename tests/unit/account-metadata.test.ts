import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

import { membersStrings } from '@/components/members/members-strings'

// Los metadatos de las pantallas de miembros: cada pestaña de /cuenta con su título (SA-19) y
// ninguna página de /cuenta o /entrar que tape el noindex de su layout (SA-21: robots.txt ya no
// las cierra, así que el noindex es lo único que las deja fuera de los buscadores).

// Las páginas leen la sesión al pintarse; aquí solo se miran sus metadatos.
vi.mock('@/lib/members/require-member', () => ({
  requireMember: vi.fn(),
  currentAccount: vi.fn(),
  redirectIfSignedIn: vi.fn(),
}))
vi.mock('@/lib/members/viewer', () => ({ getViewer: vi.fn(), memberDb: vi.fn() }))
vi.mock('@/lib/members/auth', () => ({ getMemberAuth: vi.fn() }))
vi.mock('@/lib/members/profiles', () => ({ writableProfileId: vi.fn() }))
vi.mock('@/lib/members/account-data', () => ({ openSessionsOf: vi.fn() }))

const FRONTEND = 'src/app/(frontend)'

const PAGES = {
  '/cuenta': () => import('@/app/(frontend)/cuenta/(pestanas)/page'),
  '/cuenta/perfil': () => import('@/app/(frontend)/cuenta/(pestanas)/perfil/page'),
  '/cuenta/personaje': () => import('@/app/(frontend)/cuenta/(pestanas)/personaje/page'),
  '/cuenta/suscripcion': () => import('@/app/(frontend)/cuenta/(pestanas)/suscripcion/page'),
  '/cuenta/privacidad': () => import('@/app/(frontend)/cuenta/(pestanas)/privacidad/page'),
}

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return pages(path)
    return name === 'page.tsx' ? [path] : []
  })
}

describe('metadatos de las pantallas de miembros', () => {
  it.each(membersStrings.tabs)(
    '$href se titula con su pestaña, $label',
    async ({ href, label }) => {
      const page = (await PAGES[href]()) as { metadata?: { title?: unknown } }
      expect(page.metadata?.title).toBe(`${label} · Tu cuenta`)
    },
    // Importa la página entera: con la máquina cargada pasa de los 5 segundos.
    60_000,
  )

  it.each(['entrar', 'cuenta'])(
    '/%s no se indexa y ninguna de sus páginas lo cambia',
    (section) => {
      const dir = `${FRONTEND}/${section}`
      expect(readFileSync(`${dir}/layout.tsx`, 'utf8')).toContain(
        'robots: { index: false, follow: false }',
      )
      const found = pages(dir)
      expect(found.length).toBeGreaterThan(0)
      const offenders = found.filter((path) => /\brobots\b/.test(readFileSync(path, 'utf8')))
      expect(offenders.map((path) => relative(FRONTEND, path))).toEqual([])
    },
  )
})
