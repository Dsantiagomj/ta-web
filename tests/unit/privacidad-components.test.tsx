// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { onlyDigits } from '@/components/members/privacidad/AccountCode'
import { DeleteAccount, errorCodeFor } from '@/components/members/privacidad/DeleteAccount'
import { ExportCard } from '@/components/members/privacidad/ExportCard'
import { SessionsCard, type SessionRow } from '@/components/members/privacidad/SessionsCard'
import { privacidadStrings } from '@/components/members/privacidad/strings'
import { DIALOG_EXIT_MS } from '@/components/ui/wire-dialog'

// PROG-7 al cerrar sesión en todos; clearLocalProgress al borrar la cuenta (AUTH-11); el código
// del correo antes de exportar o borrar (SA-03).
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

const CHALLENGE = 'c'.repeat(32)

/**
 * `fetch` falso de las acciones con código: /api/cuenta/codigo contesta con el testigo (o con
 * `codeStatus`), y la acción con `status` y `body`.
 */
function stubCodeFetch(status: number, body: unknown, codeStatus = 200) {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
    url === '/api/cuenta/codigo'
      ? Response.json(codeStatus === 200 ? { challenge: CHALLENGE } : {}, { status: codeStatus })
      : Response.json(body ?? {}, { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

const codeInput = () => host.querySelector<HTMLInputElement>('input[autocomplete="one-time-code"]')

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
  vi.restoreAllMocks()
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

  // Sin preguntar, `beforeSignOut` deja el progreso de la cuenta en el navegador (leftOut).
  it('con progreso fuera de la cuenta pregunta qué hacer, como «Cerrar sesión»', async () => {
    type Choice = 'import' | 'discard' | 'cancel'
    beforeSignOut.mockImplementation(async (deps?: { ask?: () => Promise<Choice> }) =>
      (await deps?.ask?.()) === 'cancel' ? 'cancelled' : true,
    )
    const fetchMock = stubFetch(200, { status: true })
    await mount(<SessionsCard sessions={sessions} plan="premium" limit={2} />)
    const question = () => host.querySelector<HTMLDialogElement>('dialog.imp')
    await click(byText('Cerrar sesión en todos'))
    await click(byText('Cerrar todas las sesiones'))
    await vi.waitFor(() => expect(question()).not.toBeNull())
    expect(fetchMock).not.toHaveBeenCalled()

    // Se cierra ya y se quita de la página cuando ha terminado de salir.
    // Con la máquina cargada puede haberse ido ya: se mira el mismo diálogo, no se busca otra vez.
    const dialog = question()!
    await click(dialog.querySelector('button')!)
    expect(dialog.open).toBe(false)
    await vi.waitFor(() => expect(question()).toBeNull())
    expect(fetchMock).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()

    await click(byText('Cerrar todas las sesiones'))
    await vi.waitFor(() => expect(question()).not.toBeNull())
    await click(byText('Salir y borrarlo'))
    expect(question()!.open).toBe(false)
    // Se quita al acabar su salida: sin esperarla, ese reloj saltaba con la prueba ya terminada.
    await act(() => new Promise((done) => setTimeout(done, DIALOG_EXIT_MS)))
    expect(question()).toBeNull()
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
  async function openDialog() {
    await mount(<DeleteAccount email={EMAIL} />)
    await click(byText('Eliminar mi cuenta…'))
  }
  async function withCode(code = '123456') {
    await click(byText(privacidadStrings.code.send))
    await type(codeInput()!, code)
  }
  const emailInput = () => host.querySelector<HTMLInputElement>('input[type="email"]')!
  const submit = () => byText('Eliminar para siempre') as HTMLButtonElement

  it('con el tablero encendido dice que también borra lo suyo; apagado, no lo nombra', async () => {
    await openDialog()
    expect(host.textContent).not.toMatch(/tablero/)
    // Todo lo que borra `deleteAccountData`, no solo el progreso.
    for (const what of ['tus notas', 'tus guías guardadas', 'tus grupos', 'tus comentarios']) {
      expect(host.querySelector('.mb-list')!.textContent).toContain(what)
    }
    await mount(<DeleteAccount key="tablero" email={EMAIL} board />)
    await click(byText('Eliminar mi cuenta…'))
    expect(host.querySelector('.mb-list')!.textContent).toMatch(/anuncios y mensajes del tablero/)
    expect(host.textContent).not.toMatch(/intercambios/)
    await mount(<DeleteAccount key="intercambios" email={EMAIL} trades />)
    await click(byText('Eliminar mi cuenta…'))
    expect(host.querySelector('.mb-list')!.textContent).toContain(
      'tus intercambios de almas, también los que están en marcha',
    )
  })

  it('no pide contraseña: pide el código del correo, y solo al pulsar el botón', async () => {
    const fetchMock = stubCodeFetch(200, {})
    await openDialog()
    expect(host.querySelector('input[type="password"]')).toBeNull()
    expect(codeInput()).toBeNull()
    expect(host.textContent).toContain(privacidadStrings.code.ask(EMAIL))
    expect(fetchMock).not.toHaveBeenCalled()
    await click(byText(privacidadStrings.code.send))
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe('/api/cuenta/codigo')
    expect(JSON.parse(String(init?.body))).toEqual({ action: 'delete' })
    expect(codeInput()).not.toBeNull()
    expect(host.textContent).toContain(privacidadStrings.code.sentTo(EMAIL))
  })

  it('el botón de eliminar queda apagado hasta escribir el correo y las seis cifras', async () => {
    stubCodeFetch(200, {})
    await openDialog()
    expect(submit().disabled).toBe(true)
    await type(emailInput(), 'otro@ejemplo.test')
    await withCode()
    expect(submit().disabled).toBe(true)
    await type(emailInput(), ` ${EMAIL.toUpperCase()} `)
    expect(submit().disabled).toBe(false)
    await type(codeInput()!, '12345')
    expect(submit().disabled).toBe(true)
  })

  it('el diálogo está rotulado, dice qué se borra y que no se deshace', async () => {
    await openDialog()
    const dialog = host.querySelector('dialog')!
    expect(host.querySelector(`#${dialog.getAttribute('aria-labelledby')}`)?.textContent).toBe(
      privacidadStrings.remove.dialogTitle,
    )
    for (const item of privacidadStrings.remove.items({}))
      expect(dialog.textContent).toContain(item)
    expect(dialog.textContent).toContain(privacidadStrings.remove.undone)
    expect(host.querySelector('label[for]')?.textContent).toBe(
      privacidadStrings.remove.emailLabel(EMAIL),
    )
  })

  it('al borrarse, manda correo, código y testigo, limpia el progreso sin enviarlo y va al inicio', async () => {
    const fetchMock = stubCodeFetch(200, { deleted: true })
    await openDialog()
    await type(emailInput(), EMAIL)
    await withCode('042917')
    await click(submit())
    const [url, init] = fetchMock.mock.calls[1]!
    expect(url).toBe('/api/cuenta/borrar')
    expect(JSON.parse(String(init?.body))).toEqual({
      email: EMAIL,
      code: '042917',
      challenge: CHALLENGE,
    })
    expect(beforeSignOut).not.toHaveBeenCalled()
    expect(clearLocalProgress).toHaveBeenCalledTimes(1)
    expect(replace).toHaveBeenCalledWith('/')
  })

  it('con el código malo muestra el error, vacía el campo y no limpia nada', async () => {
    stubCodeFetch(403, { error: 'code_invalid' })
    await openDialog()
    await type(emailInput(), EMAIL)
    await withCode()
    await click(submit())
    expect(host.querySelector('[role="alert"]')?.textContent).toContain(
      privacidadStrings.remove.errors.code_invalid,
    )
    expect(codeInput()!.value).toBe('')
    expect(codeInput()!.getAttribute('aria-invalid')).toBe('true')
    expect(clearLocalProgress).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('con el correo mal escrito conserva el código', async () => {
    stubCodeFetch(400, { error: 'email_mismatch' })
    await openDialog()
    await type(emailInput(), EMAIL)
    await withCode('555555')
    await click(submit())
    expect(codeInput()!.value).toBe('555555')
  })

  it('sin sesión ofrece entrar otra vez, volviendo a Privacidad', async () => {
    stubCodeFetch(401, null)
    await openDialog()
    await type(emailInput(), EMAIL)
    await withCode()
    await click(submit())
    const link = host.querySelector<HTMLAnchorElement>('[role="alert"] a')
    expect(link?.getAttribute('href')).toBe('/entrar?next=%2Fcuenta%2Fprivacidad')
  })

  it('si no se puede mandar el código, lo dice y no muestra el campo', async () => {
    stubCodeFetch(200, {}, 429)
    await openDialog()
    await click(byText(privacidadStrings.code.send))
    expect(codeInput()).toBeNull()
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      privacidadStrings.code.rateLimited,
    )
  })

  it('mientras se borra, el botón dice «Eliminando…» y está ocupado', async () => {
    stubCodeFetch(200, {})
    await openDialog()
    await type(emailInput(), EMAIL)
    await withCode()
    let finish: (response: Response) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (finish = resolve))),
    )
    await click(submit())
    const busy = byText(privacidadStrings.remove.pending) as HTMLButtonElement
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect(busy.disabled).toBe(true)
    await act(async () => finish(Response.json({ error: 'code_invalid' }, { status: 403 })))
  })
})

describe('ExportCard', () => {
  const download = () => byText(privacidadStrings.data.download) as HTMLButtonElement | undefined

  it('con el tablero encendido dice que el archivo lleva lo suyo; apagado, no lo nombra', async () => {
    await mount(<ExportCard email={EMAIL} />)
    expect(host.textContent).not.toMatch(/tablero/)
    // Todo lo que lleva el archivo (`AccountExport`).
    for (const what of ['tus notas', 'tus guías guardadas', 'tus grupos', 'tus comentarios']) {
      expect(host.textContent).toContain(what)
    }
    await mount(<ExportCard email={EMAIL} board />)
    expect(host.textContent).toMatch(/lo que escribiste en el tablero/)
    expect(host.textContent).not.toMatch(/intercambios/)
    await mount(<ExportCard email={EMAIL} trades />)
    expect(host.textContent).toContain('las almas que ofreces, tus intercambios')
  })

  it('pide primero el código; la descarga sale con el código y el testigo', async () => {
    const fetchMock = stubCodeFetch(200, { version: 4 })
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    await mount(<ExportCard email={EMAIL} />)
    expect(download()).toBeUndefined()
    await click(byText(privacidadStrings.code.send))
    expect(JSON.parse(String(fetchMock.mock.calls[0]![1]?.body))).toEqual({ action: 'export' })
    expect(download()!.disabled).toBe(true)
    await type(codeInput()!, '7 7 7 1 2 3')
    expect(codeInput()!.value).toBe('777123')
    await click(download())
    const [url, init] = fetchMock.mock.calls[1]!
    expect(url).toBe('/api/cuenta/exportar')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toEqual({ code: '777123', challenge: CHALLENGE })
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(host.textContent).toContain(privacidadStrings.data.done)
    // El código se gastó: la próxima descarga pide otro.
    expect(codeInput()).toBeNull()
  })

  it('con el código malo lo dice y vacía el campo', async () => {
    stubCodeFetch(403, { error: 'code_invalid' })
    await mount(<ExportCard email={EMAIL} />)
    await click(byText(privacidadStrings.code.send))
    await type(codeInput()!, '123456')
    await click(download())
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      privacidadStrings.data.codeInvalid,
    )
    expect(codeInput()!.value).toBe('')
  })

  it('si el archivo se corta al llegar, lo dice, no se queda «Preparando…» y pide otro código', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url === '/api/cuenta/codigo'
        ? Response.json({ challenge: CHALLENGE })
        : new Response(
            new ReadableStream({
              start(controller) {
                controller.error(new Error('conexión cortada'))
              },
            }),
            { status: 200 },
          ),
    )
    vi.stubGlobal('fetch', fetchMock)
    await mount(<ExportCard email={EMAIL} />)
    await click(byText(privacidadStrings.code.send))
    await type(codeInput()!, '123456')
    await click(download())
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(privacidadStrings.data.failed)
    expect(host.textContent).not.toContain(privacidadStrings.data.pending)
    // El servidor ya gastó el código: el siguiente intento empieza pidiendo otro.
    expect(codeInput()).toBeNull()
    expect(byText(privacidadStrings.code.send)).toBeDefined()
  })

  it('con 429 no culpa a las descargas: también salta por intentos del código', async () => {
    stubCodeFetch(429, { error: 'rate_limited' })
    await mount(<ExportCard email={EMAIL} />)
    await click(byText(privacidadStrings.code.send))
    await type(codeInput()!, '123456')
    await click(download())
    const alert = host.querySelector('[role="alert"]')?.textContent
    expect(alert).toBe(privacidadStrings.data.rateLimited)
    expect(alert).not.toContain('archivo')
  })
})

describe('onlyDigits', () => {
  it.each([
    ['123456', '123456'],
    [' 12 34 56 ', '123456'],
    ['12-34-56-78', '123456'],
    ['abc', ''],
  ])('%j da %j', (input, expected) => {
    expect(onlyDigits(input)).toBe(expected)
  })
})

describe('errorCodeFor', () => {
  it.each([
    [400, { error: 'email_mismatch' }, 'email_mismatch'],
    [403, { error: 'code_invalid' }, 'code_invalid'],
    [429, { error: 'rate_limited' }, 'rate_limited'],
    [429, null, 'rate_limited'],
    [401, null, 'signed_out'],
    [500, null, 'generic'],
    [400, { error: 'algo_raro' }, 'generic'],
  ] as const)('%s con %j da %s', (status, body, expected) => {
    expect(errorCodeFor(status, body)).toBe(expected)
  })
})
