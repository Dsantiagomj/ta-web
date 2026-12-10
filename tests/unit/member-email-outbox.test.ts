import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { sendMemberEmail, setMemberEmailTransport } from '@/lib/members/email'

// AUTH-12: el transporte falso de las pruebas E2E. El servidor de Playwright es otro proceso
// y corre un build de producción: no puede llamar a `setMemberEmailTransport`, así que
// `MEMBER_EMAIL_OUTBOX=<carpeta>` hace que cada mensaje se escriba como un JSON en ella. En
// producción solo funciona con `E2E_OUTBOX_ALLOWED=1`: un despliegue real nunca debe guardar
// en disco enlaces de un solo uso por una variable puesta por error.
const message = {
  to: 'miembro@torrentearcano.test',
  kind: 'reset',
  url: 'http://localhost:3266/api/auth/reset-password/abc?callbackURL=%2F',
} as const

const dirs: string[] = []
const newDir = () => {
  const dir = mkdtempSync(join(tmpdir(), 'ta-outbox-'))
  dirs.push(dir)
  return dir
}

afterEach(() => {
  setMemberEmailTransport(undefined)
  vi.restoreAllMocks()
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('MEMBER_EMAIL_OUTBOX', () => {
  it('escribe cada mensaje como un JSON en la carpeta', async () => {
    const dir = newDir()
    const env = { NODE_ENV: 'test', MEMBER_EMAIL_OUTBOX: dir }
    await sendMemberEmail(message, env)
    await sendMemberEmail({ ...message, kind: 'verification' }, env)
    const files = readdirSync(dir).sort()
    expect(files).toHaveLength(2)
    const bodies = files.map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
    expect(bodies).toEqual([message, { ...message, kind: 'verification' }])
  })

  it('en producción sin E2E_OUTBOX_ALLOWED=1 lanza y no escribe nada', async () => {
    const dir = newDir()
    const error = await sendMemberEmail(message, {
      NODE_ENV: 'production',
      MEMBER_EMAIL_OUTBOX: dir,
    }).catch((e) => e)
    expect(error).toBeInstanceOf(Error)
    expect(String(error.message)).toMatch(/MEMBER_EMAIL_OUTBOX/)
    expect(String(error.message)).not.toContain(message.to)
    expect(String(error.message)).not.toContain('abc')
    expect(readdirSync(dir)).toEqual([])
  })

  it('en producción con E2E_OUTBOX_ALLOWED=1 escribe', async () => {
    const dir = newDir()
    await sendMemberEmail(message, {
      NODE_ENV: 'production',
      MEMBER_EMAIL_OUTBOX: dir,
      E2E_OUTBOX_ALLOWED: '1',
    })
    expect(readdirSync(dir)).toHaveLength(1)
  })

  it('un transporte fijado con setMemberEmailTransport gana a la carpeta', async () => {
    const dir = newDir()
    const transport = vi.fn(async () => {})
    setMemberEmailTransport(transport)
    await sendMemberEmail(message, { NODE_ENV: 'test', MEMBER_EMAIL_OUTBOX: dir })
    expect(transport).toHaveBeenCalledExactlyOnceWith(message)
    expect(readdirSync(dir)).toEqual([])
  })

  it('la carpeta gana a RESEND_API_KEY: no sale ninguna petición', async () => {
    const dir = newDir()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('sin red'))
    await sendMemberEmail(message, {
      NODE_ENV: 'test',
      MEMBER_EMAIL_OUTBOX: dir,
      RESEND_API_KEY: 're_clave',
    })
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(readdirSync(dir)).toHaveLength(1)
  })

  it('vacía no cuenta: en producción sigue lanzando el error de falta de transporte', async () => {
    const error = await sendMemberEmail(message, {
      NODE_ENV: 'production',
      MEMBER_EMAIL_OUTBOX: '',
    }).catch((e) => e)
    expect(String(error.message)).toMatch(/transporte/i)
  })
})
