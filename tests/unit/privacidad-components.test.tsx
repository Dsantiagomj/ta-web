// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DeleteAccount, errorCodeFor } from '@/components/members/privacidad/DeleteAccount'
import { SessionsCard, type SessionRow } from '@/components/members/privacidad/SessionsCard'
import { privacidadStrings } from '@/components/members/privacidad/strings'

// PROG-7 al cerrar sesión en todos; clearLocalProgress al borrar la cuenta (AUTH-11).
const beforeSignOut = vi.hoisted(() => vi.fn())
const clearLocalProgress = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/signout', () => ({ beforeSignOut, clearLocalProgress }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const EMAIL = 'mariana@ejemplo.test'
const replace = vi.fn()
let root: Root
let host: HTMLElement

async function mount(node: React.ReactNode) {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(node))
}

const byText = (text: string, tag = 'button') =>
  [...host.querySelectorAll<HTMLElement>(tag)].find((el) => el.textContent?.includes(text))
const click = (el: HTMLElement | undefined) => act(async () => el?.click())

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) =>
    Response.json(body ?? {}, { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  document.body.innerHTML = ''
  replace.mockReset()
  beforeSignOut.mockReset().mockResolvedValue(true)
  clearLocalProgress.mockReset()
  Object.defineProperty(window, 'location', {
    value: { replace },
    configurable: true,
    writable: true,
  })
})

afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
})

const sessions: SessionRow[] = [
  {
    id: 's1',
    device: 'Chrome en Windows',
    kind: 'desktop',
    lastActive: '10 de diciembre de 2026',
    current: true,
  },
  {
    id: 's2',
    device: 'Safari en iPhone',
    kind: 'phone',
    lastActive: '3 de diciembre de 2026',
    current: false,
  },
]

describe('SessionsCard', () => {
  it('lista cada sesión con su dispositivo y marca solo la actual, sin botón por sesión', async () => {
    await mount(<SessionsCard sessions={sessions} plan="premium" limit={2} />)
    const rows = [...host.querySelectorAll('.mb-session')]
    expect(rows).toHaveLength(2)
    expect(rows[0]!.textContent).toContain('Chrome en Windows')
    expect(rows[0]!.textContent).toContain('Esta sesión')
    expect(rows[1]!.textContent).not.toContain('Esta sesión')
    expect(host.querySelectorAll('.mb-session button')).toHaveLength(0)
  })

  it('«Cerrar sesión en todos» pide confirmación y no hace nada antes', async () => {
    const fetchMock = stubFetch(200, { status: true })
    await mount(<SessionsCard sessions={sessions} plan="premium" limit={2} />)
    await click(byText('Cerrar sesión en todos'))
    expect(host.querySelector('dialog')?.hasAttribute('open')).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
    expect(beforeSignOut).not.toHaveBeenCalled()
  })

  it('al confirmar envía el progreso, revoca las sesiones y vuelve al inicio', async () => {
    const fetchMock = stubFetch(200, { status: true })
    await mount(<SessionsCard sessions={sessions} plan="premium" limit={2} />)
    await click(byText('Cerrar sesión en todos'))
    await click(byText('Cerrar todas las sesiones'))
    expect(beforeSignOut).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/revoke-sessions',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(replace).toHaveBeenCalledWith('/')
  })

  it('si no se pudo enviar el progreso, no revoca nada y lo dice', async () => {
    beforeSignOut.mockResolvedValue(false)
    const fetchMock = stubFetch(200, { status: true })
    await mount(<SessionsCard sessions={sessions} plan="premium" limit={2} />)
    await click(byText('Cerrar sesión en todos'))
    await click(byText('Cerrar todas las sesiones'))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      privacidadStrings.sessions.progressNotSent,
    )
  })

  it('si el servidor falla, no sale y lo dice', async () => {
    stubFetch(500, { code: 'INTERNAL_SERVER_ERROR' })
    await mount(<SessionsCard sessions={sessions} plan="premium" limit={2} />)
    await click(byText('Cerrar sesión en todos'))
    await click(byText('Cerrar todas las sesiones'))
    expect(replace).not.toHaveBeenCalled()
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      privacidadStrings.sessions.failed,
    )
  })

  it('el diálogo está rotulado y Cancelar lo cierra sin tocar la cuenta', async () => {
    const fetchMock = stubFetch(200, {})
    await mount(<SessionsCard sessions={sessions} plan="premium" limit={2} />)
    await click(byText('Cerrar sesión en todos'))
    const dialog = host.querySelector('dialog')!
    const title = host.querySelector(`#${dialog.getAttribute('aria-labelledby')}`)
    expect(title?.textContent).toBe(privacidadStrings.sessions.dialogTitle)
    await click(byText('Cancelar'))
    expect(dialog.hasAttribute('open')).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('DeleteAccount', () => {
  async function openDialog(hasPassword: boolean) {
    await mount(<DeleteAccount email={EMAIL} hasPassword={hasPassword} />)
    await click(byText('Eliminar mi cuenta…'))
  }
  const emailInput = () => host.querySelector<HTMLInputElement>('input[type="email"]')!
  const passwordInput = () => host.querySelector<HTMLInputElement>('input[type="password"]')
  const submit = () => byText('Eliminar para siempre') as HTMLButtonElement

  it('el botón de eliminar queda apagado hasta escribir el correo (y la contraseña, si hay)', async () => {
    await openDialog(true)
    expect(submit().disabled).toBe(true)
    await type(emailInput(), 'otro@ejemplo.test')
    await type(passwordInput()!, 'clave-larga-123')
    expect(submit().disabled).toBe(true)
    await type(emailInput(), ` ${EMAIL.toUpperCase()} `)
    expect(submit().disabled).toBe(false)
    await type(passwordInput()!, '')
    expect(submit().disabled).toBe(true)
  })

  it('sin contraseña (Google o Discord) no pide contraseña y avisa de la sesión reciente', async () => {
    await openDialog(false)
    expect(passwordInput()).toBeNull()
    expect(host.textContent).toContain(privacidadStrings.remove.freshNote)
    await type(emailInput(), EMAIL)
    expect(submit().disabled).toBe(false)
  })

  it('el diálogo está rotulado, dice qué se borra y que no se deshace', async () => {
    await openDialog(true)
    const dialog = host.querySelector('dialog')!
    expect(host.querySelector(`#${dialog.getAttribute('aria-labelledby')}`)?.textContent).toBe(
      privacidadStrings.remove.dialogTitle,
    )
    for (const item of privacidadStrings.remove.items) expect(dialog.textContent).toContain(item)
    expect(dialog.textContent).toContain(privacidadStrings.remove.undone)
    expect(host.querySelector('label[for]')?.textContent).toBe(
      privacidadStrings.remove.emailLabel(EMAIL),
    )
  })

  it('al borrarse, limpia el progreso del navegador sin enviarlo y va al inicio', async () => {
    const fetchMock = stubFetch(200, { deleted: true })
    await openDialog(true)
    await type(emailInput(), EMAIL)
    await type(passwordInput()!, 'clave-larga-123')
    await click(submit())
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/cuenta/borrar')
    expect(JSON.parse(String(init?.body))).toEqual({ email: EMAIL, password: 'clave-larga-123' })
    expect(beforeSignOut).not.toHaveBeenCalled()
    expect(clearLocalProgress).toHaveBeenCalledTimes(1)
    expect(replace).toHaveBeenCalledWith('/')
  })

  it('con contraseña mala muestra el error, vacía el campo y no limpia nada', async () => {
    stubFetch(403, { error: 'wrong_password' })
    await openDialog(true)
    await type(emailInput(), EMAIL)
    await type(passwordInput()!, 'clave-equivocada')
    await click(submit())
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      privacidadStrings.remove.errors.wrong_password,
    )
    expect(passwordInput()!.value).toBe('')
    expect(passwordInput()!.getAttribute('aria-invalid')).toBe('true')
    expect(clearLocalProgress).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('con la sesión vieja ofrece entrar otra vez, volviendo a Privacidad', async () => {
    stubFetch(403, { error: 'reauth_required' })
    await openDialog(false)
    await type(emailInput(), EMAIL)
    await click(submit())
    const link = host.querySelector<HTMLAnchorElement>('[role="alert"] a')
    expect(link?.getAttribute('href')).toBe('/entrar?next=%2Fcuenta%2Fprivacidad')
  })

  it('mientras se borra, el botón dice «Eliminando…» y está ocupado', async () => {
    let finish: (response: Response) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (finish = resolve))),
    )
    await openDialog(false)
    await type(emailInput(), EMAIL)
    await click(submit())
    const busy = byText(privacidadStrings.remove.pending) as HTMLButtonElement
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect(busy.disabled).toBe(true)
    await act(async () => finish(Response.json({ error: 'wrong_password' }, { status: 403 })))
  })
})

describe('errorCodeFor', () => {
  it.each([
    [400, { error: 'email_mismatch' }, 'email_mismatch'],
    [403, { error: 'reauth_required' }, 'reauth_required'],
    [429, { error: 'rate_limited' }, 'rate_limited'],
    [429, null, 'rate_limited'],
    [401, null, 'signed_out'],
    [500, null, 'generic'],
    [400, { error: 'algo_raro' }, 'generic'],
  ] as const)('%s con %j da %s', (status, body, expected) => {
    expect(errorCodeFor(status, body)).toBe(expected)
  })
})
