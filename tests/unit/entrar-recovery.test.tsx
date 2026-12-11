// @vitest-environment happy-dom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CheckEmail } from '@/components/members/entrar/CheckEmail'
import { NewPasswordForm } from '@/components/members/entrar/NewPasswordForm'
import { ResetRequestForm } from '@/components/members/entrar/ResetRequestForm'
import { rememberEmail } from '@/components/members/entrar/pending-email'
import {
  answerWith,
  bodyOf,
  click,
  fetchMock,
  headersOf,
  host,
  json,
  mount,
  q,
  remount,
  setup,
  submit,
  teardown,
  type,
  urlOf,
} from './helpers/entrar-dom'
import { authStrings } from '@/lib/members/client/auth-strings'

// UX-3: «Revisa tu correo», recuperar la contraseña y la contraseña nueva, con `fetch`
// sustituido y un Turnstile que responde al instante.
const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

beforeEach(() => {
  setup()
  push.mockClear()
})

afterEach(teardown)

describe('CheckEmail', () => {
  const props = {
    next: '/cuenta',
    hasNext: false,
    siteKey: '1x00000000000000000000AA',
    beta: false,
  }

  it('dice la dirección, el aviso del spam y no deja reenviar hasta pasar 20 segundos', async () => {
    vi.useFakeTimers()
    rememberEmail('ana@ejemplo.com')
    answerWith(json({ status: true }))
    await mount(<CheckEmail {...props} />)
    expect(q('h1')!.textContent).toBe('Revisa tu correo')
    // Llegar desde el formulario es un cambio de pantalla: el h1 recibe el foco.
    expect(document.activeElement).toBe(q('h1'))
    expect(q('.mb-address')!.textContent).toBe('ana@ejemplo.com')
    expect(host.textContent).toContain('Si no lo ves, mira en la carpeta de spam.')
    const resend = q<HTMLButtonElement>('.mb-btn--secondary')!
    expect(resend.disabled).toBe(true)
    // El contador no es un aviso: no se lee cada segundo.
    expect(resend.textContent).toBe('Reenviar el correo(en 0:20)')
    expect(resend.querySelector('.mb-countdown')!.getAttribute('aria-hidden')).toBe('true')

    await act(async () => {
      await vi.advanceTimersByTimeAsync(19_000)
    })
    expect(q<HTMLButtonElement>('.mb-btn--secondary')!.disabled).toBe(true)
    expect(q('.mb-countdown')!.textContent).toBe('(en 0:01)')
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_000)
    })
    expect(q<HTMLButtonElement>('.mb-btn--secondary')!.disabled).toBe(false)
    expect(q('.mb-countdown')).toBeNull()

    await click(q('.mb-btn--secondary'))
    expect(urlOf(0)).toBe('/api/auth/send-verification-email')
    expect(bodyOf(0)).toEqual({
      email: 'ana@ejemplo.com',
      callbackURL: '/entrar?verificado=1&next=%2Fcuenta',
    })
    expect(headersOf(0)).toMatchObject({ 'x-captcha-response': 'token-turnstile' })
    expect(host.textContent).toContain('Te hemos enviado otro correo.')
    // Y vuelve a esperar.
    expect(q<HTMLButtonElement>('.mb-btn--secondary')!.disabled).toBe(true)
    expect(q('.mb-countdown')!.textContent).toBe('(en 0:20)')
  })

  it('un reenvío rechazado se dice y «Usar otro correo» vuelve al registro', async () => {
    vi.useFakeTimers()
    rememberEmail('ana@ejemplo.com')
    answerWith(json({}, 429))
    await mount(<CheckEmail {...props} next="/premium" hasNext />)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000)
    })
    await click(q('.mb-btn--secondary'))
    expect(q('.mb-alert')!.textContent).toContain('Demasiados intentos')
    expect(q('a.mb-btn--ghost')!.getAttribute('href')).toBe('/entrar/registro?next=%2Fpremium')
  })

  it('sin dirección guardada (otra pestaña) no inventa una y no deja reenviar', async () => {
    answerWith()
    await mount(<CheckEmail {...props} beta />)
    expect(q('.mb-address')).toBeNull()
    expect(host.textContent).toContain('Ábrelo desde tu correo')
    expect(host.textContent).toContain('lista de la beta')
    expect(q<HTMLButtonElement>('.mb-btn--secondary')!.disabled).toBe(true)
  })
})

describe('ResetRequestForm', () => {
  const props = { siteKey: '1x00000000000000000000AA', next: '/cuenta', hasNext: false }

  it('pide el enlace con la ruta de la pantalla de nueva clave y pasa a «Revisa tu correo» con el foco en su h1', async () => {
    answerWith(json({ status: true }))
    await mount(<ResetRequestForm {...props} />)
    await type(q<HTMLInputElement>('#restablecer-email'), 'ana@ejemplo.com')
    await submit(q<HTMLFormElement>('form'))
    expect(urlOf(0)).toBe('/api/auth/request-password-reset')
    expect(bodyOf(0)).toEqual({ email: 'ana@ejemplo.com', redirectTo: '/entrar/nueva-clave' })
    expect(headersOf(0)).toMatchObject({ 'x-captcha-response': 'token-turnstile' })
    expect(q('h1')!.textContent).toBe('Revisa tu correo')
    expect(q('.mb-lead')!.textContent).toBe(
      'Si hay una cuenta con ana@ejemplo.com, te hemos enviado un enlace para elegir otra contraseña.',
    )
    expect(document.activeElement).toBe(q('h1'))
  })

  it('un correo mal escrito no sale y el error cuelga del campo', async () => {
    answerWith()
    await mount(<ResetRequestForm {...props} />)
    await type(q<HTMLInputElement>('#restablecer-email'), 'ana')
    await submit(q<HTMLFormElement>('form'))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(q('#restablecer-email')!.getAttribute('aria-invalid')).toBe('true')
    expect(q('#restablecer-email-error')!.textContent).toBe(authStrings.invalidEmail)
  })

  it('un fallo del servidor se queda en el formulario con su aviso', async () => {
    answerWith(json({ code: 'MISSING_RESPONSE' }, 400))
    await mount(<ResetRequestForm {...props} />)
    await type(q<HTMLInputElement>('#restablecer-email'), 'ana@ejemplo.com')
    await submit(q<HTMLFormElement>('form'))
    expect(q('.mb-alert')!.textContent).toBe(authStrings.captchaFailed)
    expect(q('h1')!.textContent).toBe('Recuperar contraseña')
  })
})

describe('NewPasswordForm', () => {
  const fill = async (password: string, repeat: string) => {
    await type(q<HTMLInputElement>('#nueva-password'), password)
    await type(q<HTMLInputElement>('#nueva-password-repite'), repeat)
  }

  it('sin token (o con ?error=) nace en «Este enlace ya no sirve» con su salida', async () => {
    answerWith()
    await mount(<NewPasswordForm token={undefined} />)
    expect(q('h1')!.textContent).toBe('Este enlace ya no sirve')
    const links = [...host.querySelectorAll('a')].map((a) => [
      a.textContent,
      a.getAttribute('href'),
    ])
    expect(links).toEqual([
      ['Pedir un enlace nuevo', '/entrar/restablecer'],
      ['Volver a entrar', '/entrar'],
    ])
  })

  it('las dos claves tienen que coincidir y la nueva cumplir la regla', async () => {
    answerWith()
    await mount(<NewPasswordForm token="t" />)
    await fill('corta', '')
    await submit(q<HTMLFormElement>('form'))
    expect(q('#nueva-password-error')!.textContent).toBe('Usa al menos 10 caracteres.')
    expect(q('#nueva-password-repite-error')!.textContent).toBe('Repite la contraseña.')
    await fill('una-clave-larga-1', 'una-clave-larga-2')
    await submit(q<HTMLFormElement>('form'))
    expect(q('#nueva-password-error')).toBeNull()
    expect(q('#nueva-password-repite-error')!.textContent).toContain('no coinciden')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('guarda con el token y pasa a «Contraseña cambiada» con «Entrar»', async () => {
    answerWith(json({ status: true }))
    await mount(<NewPasswordForm token="token-del-correo" />)
    await fill('una-clave-larga-1', 'una-clave-larga-1')
    await submit(q<HTMLFormElement>('form'))
    expect(urlOf(0)).toBe('/api/auth/reset-password')
    expect(bodyOf(0)).toEqual({ newPassword: 'una-clave-larga-1', token: 'token-del-correo' })
    expect(q('h1')!.textContent).toBe('Contraseña cambiada')
    expect(document.activeElement).toBe(q('h1'))
    expect(q('a')!.getAttribute('href')).toBe('/entrar')
  })

  it('un token gastado o caducado (INVALID_TOKEN) pasa a «Este enlace ya no sirve»; otro error se queda', async () => {
    answerWith(json({ code: 'INVALID_TOKEN' }, 400))
    await mount(<NewPasswordForm token="viejo" />)
    await fill('una-clave-larga-1', 'una-clave-larga-1')
    await submit(q<HTMLFormElement>('form'))
    expect(q('h1')!.textContent).toBe('Este enlace ya no sirve')

    await remount()
    answerWith(json({ code: 'PASSWORD_COMPROMISED' }, 400))
    await mount(<NewPasswordForm token="bueno" />)
    await fill('clave-filtrada-12345', 'clave-filtrada-12345')
    await submit(q<HTMLFormElement>('form'))
    expect(q('h1')!.textContent).toBe('Nueva contraseña')
    expect(q('.mb-alert')!.textContent).toContain('filtraciones')
  })
})
