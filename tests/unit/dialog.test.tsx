// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Dialog } from '@/components/ui/Dialog'
import { wireDialog } from '@/components/ui/wire-dialog'

let root: Root
let host: HTMLElement
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
})

type Props = Partial<Parameters<typeof Dialog>[0]>
const onClose = vi.fn()
const paint = (props: Props = {}) => {
  onClose.mockClear()
  act(() =>
    root.render(
      <Dialog open titleId="t" onClose={onClose} {...props}>
        <h2 id="t">Título</h2>
      </Dialog>,
    ),
  )
  return host.querySelector('dialog')!
}
const press = (target: Element) => act(() => (target as HTMLElement).click())
/** Lo que hace el navegador con Escape: `cancel` y, si nadie lo frena, cerrar. */
const escape = (dialog: HTMLDialogElement) =>
  act(() => {
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close()
  })

describe('Dialog', () => {
  it('se abre modal, con el nombre de su título, y se cierra con Escape o con un clic fuera', () => {
    let dialog = paint()
    expect(dialog.open).toBe(true)
    expect(dialog.getAttribute('aria-labelledby')).toBe('t')
    press(dialog.querySelector('h2')!)
    expect(dialog.open).toBe(true)
    press(dialog)
    expect(dialog.open).toBe(false)
    expect(onClose).toHaveBeenCalledTimes(1)

    dialog = paint({ open: false })
    dialog = paint()
    escape(dialog)
    expect(dialog.open).toBe(false)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('con algo a medias no se cierra, ni al segundo Escape', () => {
    const dialog = paint({ busy: true })
    escape(dialog)
    press(dialog)
    expect(dialog.open).toBe(true)
    // Chrome cierra el diálogo al segundo Escape aunque el primero se frenara.
    act(() => dialog.close())
    expect(dialog.open).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('con keepOutside solo se cierra con Escape', () => {
    const dialog = paint({ keepOutside: true })
    press(dialog)
    expect(dialog.open).toBe(true)
    escape(dialog)
    expect(dialog.open).toBe(false)
  })

  it('dentro de otro panel, ni sus clics ni su Escape le llegan', () => {
    const outer = vi.fn()
    const paintIn = (nested: boolean) =>
      act(() =>
        root.render(
          <div onClick={outer} onKeyDown={outer}>
            <Dialog open nested={nested} titleId="t" onClose={onClose}>
              <h2 id="t">Título</h2>
            </Dialog>
          </div>,
        ),
      )
    const use = () =>
      act(() => {
        const title = host.querySelector('h2')!
        title.click()
        title.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      })
    paintIn(true)
    use()
    expect(outer).not.toHaveBeenCalled()
    paintIn(false)
    use()
    expect(outer).toHaveBeenCalledTimes(2)
  })
})

describe('wireDialog', () => {
  it('cierra con un clic fuera o en su botón, y se suelta', () => {
    host.innerHTML = '<dialog><p>Hola</p><button data-dlg-close><i></i></button></dialog>'
    const dialog = host.querySelector('dialog')!
    const off = wireDialog(dialog)
    for (const [selector, open] of [
      ['p', true],
      ['i', false],
      [null, false],
    ] as const) {
      if (!dialog.open) dialog.showModal()
      ;(selector ? dialog.querySelector<HTMLElement>(selector)! : dialog).click()
      expect(dialog.open).toBe(open)
    }
    off()
    dialog.showModal()
    dialog.click()
    expect(dialog.open).toBe(true)
  })
})
