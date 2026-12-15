import { afterEach, describe, expect, it, vi } from 'vitest'

// La cookie de sesión del panel se fija al cargar la colección: se importa de nuevo con cada
// entorno (src/lib/site/panel-host.ts, panelAuth).
async function usersAuth() {
  vi.resetModules()
  const { Users } = await import('@/collections/Users')
  return Users.auth as { maxLoginAttempts: number; lockTime: number; cookies: unknown }
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('Users, cookie de sesión', () => {
  it('con PANEL_URL en https: Secure, Lax y sin dominio', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.torrentearcano.com')
    vi.stubEnv('PANEL_URL', 'https://panel.torrentearcano.com')

    const auth = await usersAuth()

    expect(auth.cookies).toEqual({ secure: true, sameSite: 'Lax' })
  })

  it('sin PANEL_URL y con el sitio en http (local, E2E): sin Secure, como hasta ahora', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3100')
    vi.stubEnv('PANEL_URL', '')

    const auth = await usersAuth()

    expect(auth.cookies).toEqual({ secure: false, sameSite: 'Lax' })
  })

  it('conserva el bloqueo tras 5 intentos fallidos', async () => {
    const auth = await usersAuth()

    expect(auth.maxLoginAttempts).toBe(5)
    expect(auth.lockTime).toBe(10 * 60 * 1000)
  })
})
