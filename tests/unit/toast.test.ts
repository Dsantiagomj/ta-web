// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { copyText } from '@/components/ui/copy-text'
import { prepareToast, showToast, toastMs } from '@/components/ui/toast'

// El aviso de abajo es uno para toda la web: lo que hace aquí vale para cada isla que avisa.

const toasts = () => document.querySelectorAll<HTMLElement>('.toast')
const toast = () => document.querySelector<HTMLElement>('.toast')!
const visible = () => document.querySelector('.toast[data-visible]')

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('prepareToast', () => {
  // Algunos lectores de pantalla solo anuncian lo que cambia en una región que ya estaba.
  it('deja la región vacía en la página, y el aviso usa esa misma', () => {
    prepareToast()
    const region = toast()
    expect(region.getAttribute('role')).toBe('status')
    expect(region.textContent).toBe('')
    expect(visible()).toBeNull()
    showToast('Guardada')
    prepareToast()
    expect(toasts()).toHaveLength(1)
    expect(toast()).toBe(region)
    expect(visible()?.textContent).toBe('Guardada')
  })
})

describe('showToast', () => {
  it('dice el texto en una región que se anuncia y se va solo a los 4 segundos', () => {
    showToast('Guardada')
    expect(toast().getAttribute('role')).toBe('status')
    expect(toast().getAttribute('popover')).toBe('manual')
    expect(visible()?.textContent).toBe('Guardada')
    vi.advanceTimersByTime(3999)
    expect(visible()).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(visible()).toBeNull()
    // El texto se queda mientras se desvanece, y luego se vacía.
    expect(toast().textContent).toBe('Guardada')
    vi.advanceTimersByTime(1000)
    expect(toast().textContent).toBe('')
  })

  it('dura lo que se tarda en leerlo, y 8 segundos con un botón', () => {
    expect(toastMs('Guardada')).toBe(4000)
    expect(toastMs('a'.repeat(100))).toBe(6000)
    expect(toastMs('Guardada', true)).toBe(8000)
    expect(toastMs('a'.repeat(200), true)).toBe(12_000)
  })

  it('uno nuevo reemplaza al anterior, y el reloj empieza otra vez', () => {
    showToast('Uno')
    vi.advanceTimersByTime(3000)
    showToast('Dos')
    expect(toasts()).toHaveLength(1)
    vi.advanceTimersByTime(3000)
    expect(visible()?.textContent).toBe('Dos')
  })

  it('cerrar uno que ya no está no toca al que lo reemplazó', () => {
    const closeFirst = showToast('Uno')
    const closeSecond = showToast('Dos')
    closeFirst()
    expect(visible()?.textContent).toBe('Dos')
    closeSecond()
    expect(visible()).toBeNull()
  })

  it('el botón hace lo suyo una vez, cierra el aviso y devuelve el foco', () => {
    document.body.innerHTML = '<button id="b">Marcar</button>'
    const from = document.querySelector<HTMLElement>('#b')!
    from.focus()
    const run = vi.fn()
    showToast('Hecha', { action: { label: 'Deshacer', run } })
    const button = toast().querySelector('button')!
    expect(button.textContent).toBe('Deshacer')
    expect(button.type).toBe('button')
    button.focus()
    button.click()
    expect(run).toHaveBeenCalledTimes(1)
    expect(visible()).toBeNull()
    expect(document.activeElement).toBe(from)
  })

  it('al irse, su botón ya no se alcanza', () => {
    showToast('Hecha', { action: { label: 'Deshacer', run: () => {} } })
    vi.advanceTimersByTime(8000)
    expect(toast().inert).toBe(true)
    showToast('Otra')
    expect(toast().inert).toBe(false)
  })

  it('con un diálogo abierto va dentro de él', () => {
    document.body.innerHTML = '<dialog></dialog><dialog open id="d"></dialog>'
    showToast('Dentro')
    expect(toast().parentElement?.id).toBe('d')
  })

  it('con uno encima de otro, va en el que tiene el foco', () => {
    document.body.innerHTML =
      '<dialog open id="arriba"><button>Reportar</button></dialog><dialog open id="abajo"></dialog>'
    document.querySelector('button')!.focus()
    showToast('Gracias')
    expect(toast().parentElement?.id).toBe('arriba')
  })

  it.each([
    ['se cierra', (d: Element) => d.removeAttribute('open')],
    ['se quita', (d: Element) => d.remove()],
  ])('si el diálogo %s, el aviso sigue en la página', async (_, leave) => {
    document.body.innerHTML = '<dialog open></dialog>'
    showToast('Gracias')
    leave(document.querySelector('dialog')!)
    await vi.advanceTimersByTimeAsync(0)
    expect(toast().parentElement).toBe(document.body)
    expect(visible()?.textContent).toBe('Gracias')
  })

  it('cada aviso se pone encima de lo último que se abrió', () => {
    showToast('Uno')
    const calls: string[] = []
    Object.assign(toast(), {
      hidePopover: () => calls.push('hide'),
      showPopover: () => calls.push('show'),
    })
    showToast('Dos')
    expect(calls).toEqual(['hide', 'show'])
  })

  it('en otra ventana, va en su documento', () => {
    const other = document.implementation.createHTMLDocument()
    showToast('Copiado', { doc: other })
    expect(other.querySelector('.toast')?.textContent).toBe('Copiado')
    expect(toast()).toBeNull()
  })
})

describe('copyText', () => {
  const clipboard = (value: unknown) =>
    Object.defineProperty(navigator, 'clipboard', { value, configurable: true })

  it('copia, lo dice y devuelve true', async () => {
    const writeText = vi.fn(async () => {})
    clipboard({ writeText })
    expect(await copyText('/travel 1,2', { copied: 'Copiado', failed: 'No' })).toBe(true)
    expect(writeText).toHaveBeenCalledWith('/travel 1,2')
    expect(visible()?.textContent).toBe('Copiado')
  })

  it.each([
    ['el navegador no deja', { writeText: async () => Promise.reject(new Error('denied')) }],
    ['no hay portapapeles', undefined],
  ])('si %s, dice qué hacer y devuelve false', async (_, value) => {
    clipboard(value)
    expect(await copyText('x', { copied: 'Copiado', failed: 'Escríbelo' })).toBe(false)
    expect(visible()?.textContent).toBe('Escríbelo')
  })

  it('sin textos no avisa: quien lo llama lo dice a su manera', async () => {
    clipboard({ writeText: async () => {} })
    expect(await copyText('x')).toBe(true)
    expect(visible()).toBeNull()
  })

  it('un texto que aún llega se copia cuando está', async () => {
    const writeText = vi.fn(async () => {})
    clipboard({ writeText })
    expect(await copyText(Promise.resolve('tarde'))).toBe(true)
    expect(writeText).toHaveBeenCalledWith('tarde')
  })
})
