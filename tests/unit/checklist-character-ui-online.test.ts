// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { startCharacterUi } from '@/components/checklist/character-ui'
import { CHARACTER_KEY } from '@/lib/checklists/progress/character'

// Lo que pinta «Progreso de» se descarga aparte (character-chip.ts) y sin conexión no llega. En su
// propio archivo: aquí la descarga falla a propósito, y un módulo ya cargado no vuelve a pedirse.

const net = vi.hoisted(() => ({ down: true, asked: 0 }))
vi.mock('@/components/checklist/character-chip', (original) => {
  net.asked += 1
  if (net.down) throw new Error('sin conexión')
  return original()
})

const chip = () => document.querySelector('.ck-chip')
/** El sitio reservado, con su alto (character-ui.css). */
const slot = () => document.querySelector('.ck-who')
const connected = (on: boolean) => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(on)
const online = () => window.dispatchEvent(new Event('online'))
/** Tiempo de sobra para que un import() ya pedido termine. */
const settled = () => new Promise((done) => setTimeout(done, 20))
const start = () =>
  startCharacterUi({ host: document.querySelector<HTMLElement>('header'), onUnhandled() {} })

let logged: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  const person = (id: string) => ({ id, name: id, server: null, head: null, readOnly: false })
  localStorage.setItem(
    CHARACTER_KEY,
    JSON.stringify({ v: 1, active: 'Lin', list: [person('Lin'), person('Kiwi')] }),
  )
  document.body.innerHTML = '<header></header>'
  net.down = true
  net.asked = 0
  connected(false)
})
afterEach(() => vi.restoreAllMocks())

it('si la página se cerró, volver la conexión no pide nada', async () => {
  const ui = start()
  await vi.waitFor(() => expect(logged).toHaveBeenCalled())
  ui.destroy()
  net.down = false
  online()
  await settled()
  expect(net.asked).toBe(1)
  expect(chip()).toBeNull()
})

it('si la página se cerró antes de que fallara, no deja nada esperando la conexión', async () => {
  const listen = vi.spyOn(window, 'addEventListener')
  const ui = start()
  ui.destroy()
  await vi.waitFor(() => expect(net.asked).toBe(1))
  await settled()
  expect(listen).not.toHaveBeenCalledWith('online', expect.anything(), expect.anything())
  expect(logged).not.toHaveBeenCalled()
})

it('si falla con conexión no va a llegar: el sitio se quita y no se pide a cada cambio', async () => {
  connected(true)
  const ui = start()
  expect(slot()).not.toBeNull()
  await vi.waitFor(() => expect(slot()).toBeNull())
  expect(logged).toHaveBeenCalledTimes(1)

  ui.refresh()
  await settled()
  expect(slot()).toBeNull()
  expect(net.asked).toBe(1)

  // Decía que había conexión y no era verdad: al volver, se prueba otra vez.
  online()
  expect(slot()).not.toBeNull()
  await vi.waitFor(() => expect(logged).toHaveBeenCalledTimes(2))
  expect(slot()).toBeNull()
  ui.destroy()
})

it('si no se pudo descargar, lo pide otra vez cada vez que vuelve la conexión, hasta que llega', async () => {
  const ui = start()
  await vi.waitFor(() => expect(logged).toHaveBeenCalledTimes(1))
  expect(chip()).toBeNull()
  // Vendrá: su sitio espera.
  expect(slot()).not.toBeNull()

  online()
  await vi.waitFor(() => expect(logged).toHaveBeenCalledTimes(2))
  expect(chip()).toBeNull()

  net.down = false
  online()
  await vi.waitFor(() => expect(chip()?.textContent).toContain('Lin'))
  online()
  await settled()
  expect(net.asked).toBe(3)
  expect(document.querySelectorAll('.ck-chip')).toHaveLength(1)
  ui.destroy()
})
