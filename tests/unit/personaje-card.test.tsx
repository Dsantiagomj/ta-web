// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PersonajeCard } from '@/components/members/personaje/PersonajeCard'

// La tarjeta de /cuenta/personaje (PROG-9, S15): el nombre se cambia ahí mismo y el servidor
// manda; los errores salen en español y no se pierde lo escrito.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const PROFILE = { id: '3f0c2f0e-6e0a-4d8e-9d52-5b8d1a2c7e11', name: 'Principal', isDefault: true }

let host: HTMLElement
let root: Root
const fetchMock = vi.fn()

const $ = <T extends Element>(selector: string) => host.querySelector<T>(selector)
const button = (label: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent === label)

async function render(initial: typeof PROFILE | null = PROFILE) {
  await act(async () => root.render(<PersonajeCard initial={initial} />))
}

async function click(el: Element | null | undefined) {
  await act(async () => (el as HTMLElement).click())
}

async function type(value: string) {
  const input = $<HTMLInputElement>('input')!
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function submit() {
  await act(async () => {
    $('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
}

function reply(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    }),
  )
}

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
  fetchMock.mockReset()
  vi.unstubAllGlobals()
})

describe('PersonajeCard', () => {
  it('muestra el nombre y un botón para cambiarlo, sin formulario', async () => {
    await render()
    expect($('h3')?.textContent).toBe('Principal')
    expect(button('Cambiar nombre')).toBeTruthy()
    expect($('form')).toBeNull()
  })

  it('no menciona Premium, precios ni bloqueos', async () => {
    await render()
    expect(host.textContent).not.toMatch(/premium|precio|bloquead/i)
  })

  it('guarda el nombre con PATCH, recortado, y lo muestra con el aviso «Nombre guardado.»', async () => {
    await render()
    await click(button('Cambiar nombre'))
    await type('  Ayla  ')
    reply(200, { profile: { ...PROFILE, name: 'Ayla' } })
    await submit()

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/personajes/${PROFILE.id}`,
      expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ name: 'Ayla' }) }),
    )
    expect($('h3')?.textContent).toBe('Ayla')
    expect($('[role="status"]')?.textContent).toBe('Nombre guardado.')
    expect(document.activeElement).toBe(button('Cambiar nombre'))
  })

  it('con un rechazo del servidor deja lo escrito y explica el motivo', async () => {
    await render()
    await click(button('Cambiar nombre'))
    await type('x'.repeat(10))
    reply(400, { error: 'invalid_name' })
    await submit()

    const input = $<HTMLInputElement>('input')!
    expect(input.value).toBe('x'.repeat(10))
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect($('[role="alert"]')?.textContent).toMatch(/entre 1 y 40/)
    expect(input.getAttribute('aria-describedby')).toContain($('[role="alert"]')!.id)
  })

  it('sin sesión (401) y sin red dan mensajes distintos', async () => {
    await render()
    await click(button('Cambiar nombre'))
    await type('Ayla')
    reply(401, null)
    await submit()
    expect($('[role="alert"]')?.textContent).toMatch(/sesión terminó/)

    fetchMock.mockRejectedValueOnce(new TypeError('red caída'))
    await submit()
    expect($('[role="alert"]')?.textContent).toMatch(/No pudimos guardar/)
  })

  it('Cancelar descarta el borrador y no llama al servidor', async () => {
    await render()
    await click(button('Cambiar nombre'))
    await type('Otro')
    await click(button('Cancelar'))
    expect(fetchMock).not.toHaveBeenCalled()
    expect($('h3')?.textContent).toBe('Principal')
  })

  it('guardar el mismo nombre no llama al servidor', async () => {
    await render()
    await click(button('Cambiar nombre'))
    await submit()
    expect(fetchMock).not.toHaveBeenCalled()
    expect($('form')).toBeNull()
  })

  it('sin personaje pide el nombre y lo crea con POST', async () => {
    await render(null)
    expect($('label')?.textContent).toBe('Ponle nombre a tu personaje')
    expect(button('Cancelar')).toBeUndefined()
    await type('Ayla')
    reply(201, { profile: { ...PROFILE, name: 'Ayla' } })
    await submit()

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/personajes',
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ name: 'Ayla' }) }),
    )
    expect($('h3')?.textContent).toBe('Ayla')
  })
})
