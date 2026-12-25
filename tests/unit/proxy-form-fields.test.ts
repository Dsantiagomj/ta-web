import { NextRequest } from 'next/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { proxy } from '@/proxy'

// Las reglas están en form-fields.test.ts; aquí, que el proxy las aplique, y antes que nada más.

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://www.torrentearcano.com'))
afterEach(() => vi.unstubAllEnvs())

const ask = (address: string, init: { method?: string; headers?: Record<string, string> } = {}) =>
  proxy(new NextRequest(address, init))

it.each([
  ['https://www.torrentearcano.com/entrar?email=a%40b.test&password=clave&next=%2Fcuenta', 307],
  // El dominio sin www también redirige: no puede llevarse los campos.
  ['https://torrentearcano.com/entrar?password=clave&next=%2Fcuenta', 307],
])('%s', async (address, status) => {
  const response = await ask(address, { headers: { host: new URL(address).host } })
  expect(response.status).toBe(status)
  expect(response.headers.get('location')).toBe(
    'https://www.torrentearcano.com/entrar?next=%2Fcuenta',
  )
  expect(response.headers.get('cache-control')).toContain('no-store')
})

it('un POST a la página vuelve a ella', async () => {
  const response = await ask('https://www.torrentearcano.com/entrar', { method: 'POST' })
  expect(response.status).toBe(303)
  expect(response.headers.get('location')).toBe('https://www.torrentearcano.com/entrar')
})

it('la API y el panel siguen como estaban', async () => {
  for (const [path, method] of [
    ['/api/auth/sign-in/email?password=x', 'POST'],
    ['/admin?password=x', 'GET'],
    ['/admin/login', 'POST'],
  ] as const) {
    const response = await ask(`https://www.torrentearcano.com${path}`, { method })
    expect(response.headers.has('location'), path).toBe(false)
  }
})
