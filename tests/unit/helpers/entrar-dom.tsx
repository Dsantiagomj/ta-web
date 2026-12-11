// @vitest-environment happy-dom
// Lo común de las pruebas de las pantallas de /entrar: el montaje en happy-dom, un `fetch` y un
// `location` sustituidos, un Turnstile que responde al instante y las acciones de quien usa la
// pantalla (escribir, marcar, enviar, pulsar).
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { vi } from 'vitest'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

export let root: Root
export let host: HTMLElement
export let fetchMock: ReturnType<typeof vi.fn>
export let assign: ReturnType<typeof vi.fn>

type Answer = Response | Promise<Response>
export const answerWith = (...answers: Answer[]) => {
  fetchMock = vi.fn(async () => answers.shift() ?? json({}))
  vi.stubGlobal('fetch', fetchMock)
}

export async function mount(element: ReactElement) {
  await act(async () => {
    root.render(element)
  })
}

/** Desmonta y vuelve a montar desde cero en el mismo contenedor. */
export async function remount() {
  await act(async () => root.unmount())
  root = createRoot(host)
}

export const q = <T extends Element = HTMLElement>(selector: string) =>
  host.querySelector<T>(selector)

export async function type(input: HTMLInputElement | null, value: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(input, value)
    input!.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

export async function check(input: HTMLInputElement | null) {
  await act(async () => {
    input!.click()
  })
}

export async function submit(form: HTMLFormElement | null) {
  await act(async () => {
    form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await settle()
}

/** Deja correr la respuesta del servidor y el foco del siguiente cuadro. */
export async function settle() {
  await act(async () => {
    if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(20)
    else await new Promise((resolve) => setTimeout(resolve, 20))
  })
}

export async function click(button: Element | null) {
  await act(async () => {
    ;(button as HTMLElement).click()
  })
  await settle()
}

export const bodyOf = (call: number): Record<string, unknown> =>
  JSON.parse(String((fetchMock.mock.calls[call] as [string, RequestInit])[1].body))
export const headersOf = (call: number) =>
  (fetchMock.mock.calls[call] as [string, RequestInit])[1].headers
export const urlOf = (call: number) => (fetchMock.mock.calls[call] as [string, RequestInit])[0]

export function setup() {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  assign = vi.fn()
  vi.stubGlobal('location', { assign })
  sessionStorage.clear()
  // Un Turnstile que da el token en cuanto se dibuja.
  ;(window as unknown as { turnstile: unknown }).turnstile = {
    render: (_el: HTMLElement, options: { callback: (token: string) => void }) => {
      options.callback('token-turnstile')
      return 'widget-1'
    },
    reset: vi.fn(),
    remove: vi.fn(),
  }
  // Sin esperas de animación: el cambio de estado es inmediato.
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }))
}

export async function teardown() {
  await act(async () => root.unmount())
  host.remove()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  delete (window as unknown as { turnstile?: unknown }).turnstile
}
