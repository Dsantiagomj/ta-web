// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { PageEnhancements } from '@/components/game/PageEnhancements'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

let root: Root
beforeEach(async () => {
  document.body.innerHTML = `
    <section data-theme="bonta" data-mode="light"><figure>
      <a href="https://media.test/a.png" data-image-viewer data-image-width="1200" data-image-height="800">
        <img src="/a-480.webp" alt="El mapa" width="480" height="320">
      </a>
      <figcaption>La entrada</figcaption>
    </figure></section>
    <a href="https://media.test/b.png" data-image-viewer><img src="/b.webp" alt="" width="30" height="20"></a>
    <div id="isla"></div>`
  root = createRoot(document.querySelector('#isla')!)
  await act(async () => root.render(<PageEnhancements />))
})
afterEach(() => act(async () => root.unmount()))

const dialog = () => document.querySelector<HTMLDialogElement>('dialog.viewer')!
const open = async (link: HTMLAnchorElement) => {
  const click = new MouseEvent('click', { bubbles: true, cancelable: true })
  await act(async () => void link.dispatchEvent(click))
  await vi.waitFor(async () => {
    await act(async () => {})
    expect(dialog()?.open).toBe(true)
  })
  return click
}

it('el visor no está en la página hasta que se abre una captura', async () => {
  expect(dialog()).toBeNull()
  const [first, second] = document.querySelectorAll<HTMLAnchorElement>('[data-image-viewer]')

  const click = await open(first!)
  expect(click.defaultPrevented).toBe(true)
  expect(dialog().getAttribute('aria-label')).toBe('Imagen a pantalla completa')
  expect(dialog().dataset).toMatchObject({ theme: 'bonta', mode: 'light' })
  const image = dialog().querySelector('img')!
  expect([image.src, image.alt, image.width, image.height]).toEqual([
    'https://media.test/a.png',
    'El mapa',
    1200,
    800,
  ])
  expect(dialog().querySelector('figcaption')!.textContent).toBe('La entrada')

  // Un clic fuera de la imagen lo cierra; el foco vuelve a la captura y la imagen se ve salir.
  await act(async () => dialog().click())
  expect(dialog().open).toBe(false)
  expect(document.activeElement).toBe(first)
  expect(dialog().querySelector('img')).not.toBeNull()

  await open(second!)
  expect(dialog().querySelector('img')!.src).toBe('https://media.test/b.png')
  expect(dialog().querySelector('figcaption')).toBeNull()
})

it('con una tecla modificadora, el enlace abre su destino', async () => {
  const link = document.querySelector<HTMLAnchorElement>('[data-image-viewer]')!
  // El último en verlo: apunta si la página frenó el clic y evita que la prueba navegue.
  let stopped: boolean | undefined
  const last = (event: Event) => {
    stopped = event.defaultPrevented
    event.preventDefault()
  }
  window.addEventListener('click', last, { once: true })
  const click = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })
  await act(async () => void link.dispatchEvent(click))
  expect(stopped).toBe(false)
  expect(dialog()).toBeNull()
})
