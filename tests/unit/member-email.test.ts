import { afterEach, describe, expect, it, vi } from 'vitest'

import { sendMemberEmail, setMemberEmailTransport } from '@/lib/members/email'

// El envío de correos de miembros (AUTH-3): una interfaz pequeña que Resend rellenará en
// AUTH-8. Sin transporte, en producción falla a gritos; fuera de ella no hace nada ni
// escribe el correo de nadie en los registros.
const message = {
  to: 'miembro@torrentearcano.test',
  kind: 'verification',
  url: 'https://www.torrentearcano.com/api/auth/verify-email?token=secreto',
} as const

afterEach(() => {
  setMemberEmailTransport(undefined)
  vi.restoreAllMocks()
})

describe('sendMemberEmail', () => {
  it('entrega el mensaje al transporte configurado', async () => {
    const transport = vi.fn(async () => {})
    setMemberEmailTransport(transport)
    await sendMemberEmail(message, { NODE_ENV: 'production' })
    expect(transport).toHaveBeenCalledExactlyOnceWith(message)
  })

  it('en producción, sin transporte, lanza un error que no lleva el correo ni el enlace', async () => {
    const error = await sendMemberEmail(message, { NODE_ENV: 'production' }).catch((e) => e)
    expect(error).toBeInstanceOf(Error)
    expect(String(error.message)).toMatch(/transporte/i)
    expect(String(error.message)).not.toContain(message.to)
    expect(String(error.message)).not.toContain('secreto')
  })

  it('fuera de producción, sin transporte, no falla y no escribe nada personal', async () => {
    const spies = (['log', 'info', 'warn', 'error'] as const).map((level) =>
      vi.spyOn(console, level).mockImplementation(() => {}),
    )
    await expect(sendMemberEmail(message, { NODE_ENV: 'development' })).resolves.toBeUndefined()
    for (const spy of spies) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain(message.to)
      expect(JSON.stringify(spy.mock.calls)).not.toContain('secreto')
    }
  })
})
