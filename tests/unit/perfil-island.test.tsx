// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { PerfilIsland, type PerfilProps } from '@/components/members/perfil/PerfilIsland'
import { perfilStrings as s } from '@/components/members/perfil/perfil-strings'
import { identityStrings as idS } from '@/components/members/identity/identity-strings'
import { ACCOUNT_CHANGED_EVENT } from '@/lib/members/client/avatar-api'

const refresh = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))

// UX-3, Perfil (S1, S3, S4): la isla de /cuenta con `fetch` falso. Cada prueba dice qué
// devuelve /api/auth/*; las peticiones se guardan para comprobar a qué ruta y con qué cuerpo.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Reply = { status?: number; body?: unknown }
type Calls = { path: string; method: string; body: unknown }[]

const accounts = (...providerIds: string[]) =>
  providerIds.map((providerId, i) => ({ id: `fila-${i}`, providerId }))

let root: Root
let host: HTMLElement
let calls: Calls

async function mount(
  routes: Record<string, Reply>,
  props: Partial<PerfilProps> = {},
): Promise<HTMLElement> {
  calls = []
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      const path = url.replace('/api/auth', '')
      calls.push({
        path,
        method: init?.method ?? 'GET',
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
      })
      const reply = routes[path] ?? { status: 404, body: {} }
      return Promise.resolve(Response.json(reply.body ?? {}, { status: reply.status ?? 200 }))
    }),
  )
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => {
    root.render(
      <PerfilIsland
        name="Mariana"
        email="mariana@ejemplo.test"
        avatar={null}
        avatarUploaded={false}
        hasCharacter
        providers={['google', 'discord']}
        linkError={null}
        {...props}
      />,
    )
  })
  return host
}

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  refresh.mockClear()
})

const button = (label: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent === label) as HTMLButtonElement
const field = (label: string) =>
  [...host.querySelectorAll('label')].find((l) => l.textContent === label)
    ?.control as HTMLInputElement

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
const click = (el: Element) => act(async () => (el as HTMLElement).click())
const submit = (form: HTMLFormElement | null) =>
  act(async () => form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))

describe('imagen (S6)', () => {
  const HEAD = '/img/game/cabezas/sram-mujer.webp'
  const fileInput = () => host.querySelector<HTMLInputElement>('input[type="file"]')!
  async function pick(file: File) {
    Object.defineProperty(fileInput(), 'files', { value: [file], configurable: true })
    await act(async () => {
      fileInput().dispatchEvent(new Event('change', { bubbles: true }))
    })
  }
  const status = () =>
    [...host.querySelectorAll('.mb-avatar-pick__msg')].map((p) => p.textContent).join(' ')

  it('con la cabeza del personaje lo explica, el botón abre el selector y no hay «Volver»', async () => {
    await mount({ '/list-accounts': { body: accounts('google') } }, { avatar: HEAD })
    expect(host.textContent).toContain(idS.noteHead)
    expect(host.querySelector('.mb-pic--head img')?.getAttribute('src')).toBe(HEAD)
    expect(button(idS.resetToCharacter)).toBeUndefined()
    expect(fileInput().accept).toBe('image/png,image/jpeg,image/webp')
    const opened = vi.fn()
    fileInput().addEventListener('click', opened)
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="Cambiar tu imagen"]')!.click(),
    )
    expect(opened).toHaveBeenCalled()
  })

  it('una imagen válida se sube tal cual, refresca y avisa a la cabecera', async () => {
    await mount(
      { '/list-accounts': { body: accounts('google') }, '/api/cuenta/avatar': { body: {} } },
      { avatar: HEAD },
    )
    const announced = vi.fn()
    window.addEventListener(ACCOUNT_CHANGED_EVENT, announced)
    const file = new File([new Uint8Array(10)], 'yo.png', { type: 'image/png' })
    await pick(file)

    const upload = calls.find((c) => c.path === '/api/cuenta/avatar')!
    expect(upload.method).toBe('POST')
    expect(upload.body).toBe(file)
    expect(status()).toContain(idS.saved)
    expect(refresh).toHaveBeenCalled()
    expect(announced).toHaveBeenCalled()
    window.removeEventListener(ACCOUNT_CHANGED_EVENT, announced)
  })

  it('un archivo de más de 2 MB o de otro tipo no sale al servidor y dice por qué', async () => {
    await mount({ '/list-accounts': { body: accounts('google') } }, { avatar: HEAD })
    await pick(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'grande.png', { type: 'image/png' }))
    expect(status()).toContain(idS.errors.too_large)
    await pick(new File(['x'], 'yo.gif', { type: 'image/gif' }))
    expect(status()).toContain(idS.errors.unsupported_type)
    expect(calls.some((c) => c.path === '/api/cuenta/avatar')).toBe(false)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('si el servidor no puede leer la imagen lo dice y no refresca', async () => {
    await mount(
      {
        '/list-accounts': { body: accounts('google') },
        '/api/cuenta/avatar': { status: 400, body: { error: 'invalid_image' } },
      },
      { avatar: HEAD },
    )
    await pick(new File(['no es png'], 'yo.png', { type: 'image/png' }))
    expect(status()).toContain(idS.errors.invalid_image)
    expect(refresh).not.toHaveBeenCalled()
  })

  it('con una imagen subida, «Volver a mi personaje» la quita con DELETE', async () => {
    await mount(
      {
        '/list-accounts': { body: accounts('google') },
        '/api/cuenta/avatar': { status: 204 },
      },
      { avatar: '/api/cuenta/avatar?v=abc', avatarUploaded: true },
    )
    expect(host.textContent).toContain(idS.noteUploaded)
    await act(async () => button(idS.resetToCharacter).click())
    expect(calls.find((c) => c.path === '/api/cuenta/avatar')?.method).toBe('DELETE')
    expect(refresh).toHaveBeenCalled()
  })

  it('sin personaje, el botón para quitarla dice «Quitar la imagen»', async () => {
    await mount(
      { '/list-accounts': { body: accounts('google') } },
      { avatar: '/api/cuenta/avatar?v=abc', avatarUploaded: true, hasCharacter: false },
    )
    expect(button(idS.remove)).toBeDefined()
    expect(button(idS.resetToCharacter)).toBeUndefined()
  })
})

describe('nombre', () => {
  it('guarda el nombre recortado con update-user y avisa', async () => {
    await mount({ '/list-accounts': { body: accounts('credential') }, '/update-user': {} })
    await type(field(s.nameLabel), '  Mari  ')
    await submit(field(s.nameLabel).form)
    expect(calls.find((c) => c.path === '/update-user')).toMatchObject({
      method: 'POST',
      body: { name: 'Mari' },
    })
    expect(field(s.nameLabel).form!.querySelector('[role="status"]')?.textContent).toContain(
      s.nameSaved,
    )
    expect(refresh).toHaveBeenCalled()
  })

  it('un nombre vacío no sale al servidor y marca el campo como inválido', async () => {
    await mount({ '/list-accounts': { body: accounts('credential') } })
    await type(field(s.nameLabel), '   ')
    await submit(field(s.nameLabel).form)
    const input = field(s.nameLabel)
    expect(calls.some((c) => c.path === '/update-user')).toBe(false)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const described = input.getAttribute('aria-describedby')!.split(' ')
    expect(described.map((id) => document.getElementById(id)?.textContent)).toContain(s.nameEmpty)
  })

  it('muestra el error que devuelve el servidor', async () => {
    await mount({
      '/list-accounts': { body: accounts('credential') },
      '/update-user': { status: 429, body: {} },
    })
    await submit(field(s.nameLabel).form)
    expect(host.querySelector('[role="alert"]')?.textContent).toMatch(/Demasiados intentos/)
  })
})

describe('correo', () => {
  it('pide el cambio con callbackURL /cuenta y explica que nada cambia hasta confirmar', async () => {
    await mount({ '/list-accounts': { body: accounts('credential') }, '/change-email': {} })
    await click(button(s.emailChange))
    await type(field(s.emailNewLabel), 'nueva@ejemplo.test')
    await submit(field(s.emailNewLabel).form)
    expect(calls.find((c) => c.path === '/change-email')?.body).toEqual({
      newEmail: 'nueva@ejemplo.test',
      callbackURL: '/cuenta',
    })
    // El primer enlace va al correo de ahora: el mensaje manda a mirar ese buzón.
    expect(host.textContent).toContain(s.emailPending('mariana@ejemplo.test', 'nueva@ejemplo.test'))
    expect(s.emailPending('mariana@ejemplo.test', 'nueva@ejemplo.test')).toMatch(
      /mariana@ejemplo\.test/,
    )
  })

  it('el mismo correo no sale al servidor', async () => {
    await mount({ '/list-accounts': { body: accounts('credential') } })
    await click(button(s.emailChange))
    await type(field(s.emailNewLabel), 'MARIANA@ejemplo.test')
    await submit(field(s.emailNewLabel).form)
    expect(calls.some((c) => c.path === '/change-email')).toBe(false)
    expect(host.textContent).toContain(s.emailSame)
  })
})

describe('contraseña', () => {
  const open = async () => {
    await click(button(s.passwordChange))
  }

  it('con contraseña, cambia la clave y cierra las demás sesiones', async () => {
    await mount({ '/list-accounts': { body: accounts('credential') }, '/change-password': {} })
    await open()
    await type(field(s.passwordCurrent), 'la-de-ahora-1')
    await type(field(s.passwordNew), 'una-clave-larga-nueva-2')
    await submit(field(s.passwordNew).form)
    expect(calls.find((c) => c.path === '/change-password')?.body).toEqual({
      currentPassword: 'la-de-ahora-1',
      newPassword: 'una-clave-larga-nueva-2',
      revokeOtherSessions: true,
    })
    expect(host.textContent).toContain(s.passwordSaved)
  })

  it('una contraseña actual equivocada se marca en su campo', async () => {
    await mount({
      '/list-accounts': { body: accounts('credential') },
      '/change-password': { status: 400, body: { code: 'INVALID_PASSWORD' } },
    })
    await open()
    await type(field(s.passwordCurrent), 'equivocada-1')
    await type(field(s.passwordNew), 'una-clave-larga-nueva-2')
    await submit(field(s.passwordNew).form)
    const current = field(s.passwordCurrent)
    expect(current.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(current.getAttribute('aria-describedby')!)?.textContent).toBe(
      s.passwordCurrentWrong,
    )
  })

  it('una contraseña nueva corta no sale al servidor', async () => {
    await mount({ '/list-accounts': { body: accounts('credential') } })
    await open()
    await type(field(s.passwordCurrent), 'la-de-ahora-1')
    await type(field(s.passwordNew), 'corta')
    await submit(field(s.passwordNew).form)
    expect(calls.some((c) => c.path === '/change-password')).toBe(false)
    expect(host.textContent).toContain(s.passwordTooShort)
  })

  it('sin contraseña (solo Google) no hay formulario, hay una nota', async () => {
    await mount({ '/list-accounts': { body: accounts('google') } })
    expect(button(s.passwordChange)).toBeUndefined()
    expect(host.textContent).toContain(s.passwordSocialOnly('Google'))
  })
})

describe('cuentas vinculadas', () => {
  it('muestra solo los proveedores del servidor', async () => {
    await mount({ '/list-accounts': { body: accounts('credential') } }, { providers: ['google'] })
    expect(button(s.link('Google'))).toBeDefined()
    expect(button(s.link('Discord'))).toBeUndefined()
  })

  it('sin proveedores configurados no hay sección', async () => {
    await mount({ '/list-accounts': { body: accounts('credential') } }, { providers: [] })
    expect(host.textContent).not.toContain(s.linkedHeading)
  })

  it('«Vincular» pide link-social y sigue la URL del proveedor', async () => {
    const navigate = vi.fn()
    await mount(
      {
        '/list-accounts': { body: accounts('credential') },
        '/link-social': {
          body: { url: 'https://discord.com/oauth2/authorize?x=1', redirect: true },
        },
      },
      { navigate },
    )
    await click(button(s.link('Discord')))
    expect(calls.find((c) => c.path === '/link-social')?.body).toMatchObject({
      provider: 'discord',
      callbackURL: '/cuenta',
    })
    expect(navigate).toHaveBeenCalledWith('https://discord.com/oauth2/authorize?x=1')
  })

  it('«Desvincular» está desactivado, con su explicación, cuando es la única forma de entrar', async () => {
    await mount({ '/list-accounts': { body: accounts('google') } })
    const unlink = button(s.unlink)
    expect(unlink.getAttribute('aria-disabled')).toBe('true')
    expect(document.getElementById(unlink.getAttribute('aria-describedby')!)?.textContent).toBe(
      s.unlinkLast,
    )
    await click(unlink)
    expect(calls.some((c) => c.path === '/unlink-account')).toBe(false)
  })

  it('con contraseña y Google, desvincula Google y la lista se actualiza', async () => {
    await mount({
      '/list-accounts': { body: accounts('credential', 'google') },
      '/unlink-account': {},
    })
    await click(button(s.unlink))
    expect(calls.find((c) => c.path === '/unlink-account')?.body).toEqual({ accountId: 'fila-1' })
    expect(host.textContent).toContain(s.unlinked('Google'))
    expect(button(s.link('Google'))).toBeDefined()
  })

  it('enseña el error con que el proveedor devolvió al miembro', async () => {
    await mount(
      { '/list-accounts': { body: accounts('credential') } },
      { linkError: s.linkFailedGeneric },
    )
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(s.linkFailedGeneric)
  })
})

describe('carga de las formas de entrar', () => {
  it('si /list-accounts falla, avisa y deja reintentar sin enseñar un formulario de contraseña', async () => {
    await mount({ '/list-accounts': { status: 500, body: {} } })
    expect(host.textContent).toContain(s.accountsFailed)
    expect(button(s.passwordChange)).toBeUndefined()
    expect(button(s.accountsRetry)).toBeDefined()
  })
})
