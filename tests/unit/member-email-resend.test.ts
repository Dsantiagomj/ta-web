import { afterEach, describe, expect, it, vi } from 'vitest'

// El contador de la cuota (OPS-4) usa la base; estas pruebas no la tienen.
vi.mock('@/lib/members/email-quota', () => ({ countResendSend: vi.fn(async () => {}) }))

import { sendMemberEmail, setMemberEmailTransport } from '@/lib/members/email'
import { resendTransport } from '@/lib/members/email-resend'
import { countResendSend } from '@/lib/members/email-quota'
import { renderCodeEmail, renderMemberEmail } from '@/lib/members/email-templates'

// AUTH-8: los correos de miembros salen por la API de Resend con `fetch` (sin SDK) y con
// plantillas en español. El enlace es una credencial: nunca aparece en errores ni registros.
const url = 'https://www.torrentearcano.com/api/auth/verify-email?token=secreto&callbackURL=%2F'
const message = { to: 'miembro@torrentearcano.test', kind: 'verification', url } as const

function okFetch() {
  return vi.fn(async (..._args: [string, RequestInit]) => Response.json({ id: 'email-1' }))
}

function body(call: [string, RequestInit]) {
  return JSON.parse(String(call[1].body))
}

afterEach(() => {
  vi.mocked(countResendSend).mockClear()
  setMemberEmailTransport(undefined)
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('renderMemberEmail', () => {
  it.each([
    ['verification', /confirma tu correo/i],
    ['reset', /nueva contraseña/i],
    ['change-email', /confirma tu nuevo correo/i],
    ['change-email-confirm', /confirma el cambio de correo/i],
  ] as const)('%s lleva asunto en español y el enlace en el texto y el HTML', (kind, subject) => {
    const email = renderMemberEmail(kind, url)
    expect(email.subject).toMatch(subject)
    expect(email.text).toContain(url)
    expect(email.html).toContain(url.replaceAll('&', '&amp;'))
    expect(email.text).toMatch(/Torrente Arcano/)
  })

  it('el aviso del cambio de correo dice a qué dirección se quiere mudar la cuenta', () => {
    const email = renderMemberEmail('change-email-confirm', url, { newEmail: 'nueva@ejemplo.test' })
    expect(email.text).toContain('nueva@ejemplo.test')
    expect(email.html).toContain('nueva@ejemplo.test')
    expect(email.text).toMatch(/si no lo pediste tú/i)
  })

  it('escapa el enlace en el HTML para que no rompa el atributo', () => {
    const email = renderMemberEmail('reset', 'https://x.test/?a="b"&c=<d>')
    expect(email.html).not.toContain('"b"')
    expect(email.html).not.toContain('<d>')
    expect(email.html).toContain('&quot;b&quot;&amp;c=&lt;d&gt;')
  })
})

describe('renderCodeEmail', () => {
  it.each([
    ['export-code', /descargar tus datos/i],
    ['delete-code', /eliminar tu cuenta/i],
  ] as const)('%s lleva el código en el texto y el HTML, y ningún enlace', (kind, subject) => {
    const email = renderCodeEmail(kind, '042917')
    expect(email.subject).toMatch(subject)
    expect(email.text).toContain('042917')
    expect(email.html).toContain('042917')
    expect(email.text).toMatch(/caduca en diez minutos/i)
    expect(email.html).not.toMatch(/<a\b/)
    expect(email.text).not.toMatch(/https?:\/\//)
  })
})

describe('resendTransport', () => {
  it('envía a la API de Resend con la clave, el remitente y la plantilla', async () => {
    const fetch = okFetch()
    await resendTransport({
      apiKey: 're_prueba',
      from: 'Torrente Arcano <cuentas@torrentearcano.com>',
      fetch,
    })(message)
    expect(fetch).toHaveBeenCalledOnce()
    const call = fetch.mock.calls[0]
    expect(call[0]).toBe('https://api.resend.com/emails')
    expect(call[1].method).toBe('POST')
    expect(new Headers(call[1].headers).get('authorization')).toBe('Bearer re_prueba')
    expect(call[1].signal).toBeInstanceOf(AbortSignal)
    const sent = body(call)
    const email = renderMemberEmail('verification', url)
    expect(sent).toEqual({
      from: 'Torrente Arcano <cuentas@torrentearcano.com>',
      to: ['miembro@torrentearcano.test'],
      subject: email.subject,
      text: email.text,
      html: email.html,
      tags: [{ name: 'kind', value: 'verification' }],
    })
  })

  it('el aviso del cambio de correo lleva la dirección nueva y su etiqueta', async () => {
    const fetch = okFetch()
    await resendTransport({ apiKey: 're_prueba', from: 'a@b.test', fetch })({
      to: 'miembro@torrentearcano.test',
      kind: 'change-email-confirm',
      url,
      newEmail: 'nueva@ejemplo.test',
    })
    const sent = body(fetch.mock.calls[0]!)
    expect(sent.text).toContain('nueva@ejemplo.test')
    expect(sent.tags).toEqual([{ name: 'kind', value: 'change-email-confirm' }])
  })

  it('un correo de código lleva la plantilla del código y su etiqueta', async () => {
    const fetch = okFetch()
    await resendTransport({ apiKey: 're_prueba', from: 'a@b.test', fetch })({
      to: 'miembro@torrentearcano.test',
      kind: 'delete-code',
      code: '381204',
    })
    const sent = body(fetch.mock.calls[0]!)
    const email = renderCodeEmail('delete-code', '381204')
    expect(sent.subject).toBe(email.subject)
    expect(sent.text).toBe(email.text)
    expect(sent.tags).toEqual([{ name: 'kind', value: 'delete-code' }])
  })

  it('una respuesta de error lanza con el estado, sin el correo ni el enlace', async () => {
    const fetch = vi.fn(async () =>
      Response.json({ message: 'miembro@torrentearcano.test no vale' }, { status: 422 }),
    )
    const error = await resendTransport({ apiKey: 're_prueba', from: 'a@b.test', fetch })(
      message,
    ).catch((e) => e)
    expect(error).toBeInstanceOf(Error)
    expect(error.message).toContain('422')
    expect(error.message).not.toContain(message.to)
    expect(error.message).not.toContain('secreto')
    expect(error.message).not.toContain('re_prueba')
  })

  it('un fallo de red lanza sin el correo, el enlace ni la clave', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError(`fetch failed for ${url}`)
    })
    const error = await resendTransport({ apiKey: 're_prueba', from: 'a@b.test', fetch })(
      message,
    ).catch((e) => e)
    expect(error).toBeInstanceOf(Error)
    expect(error.message).not.toContain('secreto')
    expect(error.message).not.toContain(message.to)
    expect(error.message).not.toContain('re_prueba')
  })
})

describe('sendMemberEmail con RESEND_API_KEY', () => {
  it('sin transporte fijado usa Resend con el remitente por defecto', async () => {
    const fetch = okFetch()
    vi.stubGlobal('fetch', fetch)
    await sendMemberEmail(message, { NODE_ENV: 'production', RESEND_API_KEY: 're_prod' })
    expect(fetch).toHaveBeenCalledOnce()
    expect(new Headers(fetch.mock.calls[0][1].headers).get('authorization')).toBe('Bearer re_prod')
    expect(body(fetch.mock.calls[0]).from).toBe('Torrente Arcano <cuentas@torrentearcano.com>')
  })

  it('MEMBER_EMAIL_FROM cambia el remitente', async () => {
    const fetch = okFetch()
    vi.stubGlobal('fetch', fetch)
    await sendMemberEmail(message, {
      NODE_ENV: 'production',
      RESEND_API_KEY: 're_prod',
      MEMBER_EMAIL_FROM: 'Pruebas <pruebas@torrentearcano.com>',
    })
    expect(body(fetch.mock.calls[0]).from).toBe('Pruebas <pruebas@torrentearcano.com>')
  })

  it('un transporte fijado (las pruebas) gana a Resend', async () => {
    const fetch = okFetch()
    vi.stubGlobal('fetch', fetch)
    const transport = vi.fn(async () => {})
    setMemberEmailTransport(transport)
    await sendMemberEmail(message, { NODE_ENV: 'production', RESEND_API_KEY: 're_prod' })
    expect(transport).toHaveBeenCalledOnce()
    expect(fetch).not.toHaveBeenCalled()
    expect(countResendSend).not.toHaveBeenCalled()
  })

  it('cuenta para la cuota solo el envío real, y solo si Resend lo aceptó', async () => {
    vi.mocked(countResendSend).mockClear()
    vi.stubGlobal('fetch', okFetch())
    await sendMemberEmail(message, { NODE_ENV: 'production', RESEND_API_KEY: 're_prod' })
    expect(countResendSend).toHaveBeenCalledOnce()

    vi.mocked(countResendSend).mockClear()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('no', { status: 500 })),
    )
    await sendMemberEmail(message, { NODE_ENV: 'production', RESEND_API_KEY: 're_prod' }).catch(
      () => {},
    )
    expect(countResendSend).not.toHaveBeenCalled()
  })
})
