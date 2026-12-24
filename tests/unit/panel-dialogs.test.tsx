// @vitest-environment happy-dom
import { readdirSync, readFileSync } from 'node:fs'

import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CommentsQueue } from '@/components/admin/comments/CommentsQueue'
import { ItemPicker } from '@/components/admin/item-picker/ItemPicker'
import { QuestPicker } from '@/components/admin/quest-picker/QuestPicker'

// Los diálogos del panel (DESIGN.md, Components: Dialog): los dos selectores se abren, se cierran
// y se animan igual, y todos comparten el velo.

vi.mock('@payloadcms/ui', () => ({
  useConfig: () => ({ config: { serverURL: '', routes: { api: '/api' } } }),
  useLocale: () => ({ code: 'es' }),
}))

const block = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))
vi.mock('@/components/admin/comments/actions', () => ({ blockMemberAction: block }))

let host: HTMLElement
let root: Root
let signals: AbortSignal[]
let answer: (url: string) => Promise<Response>
const json = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body)))
beforeEach(() => {
  vi.useFakeTimers()
  signals = []
  answer = () => json({ docs: [], items: [] })
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    signals.push(init.signal!)
    return answer(url)
  })
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const dialog = () => document.querySelector<HTMLDialogElement>('dialog.ta-picker')
const input = () => dialog()!.querySelector('input')!
const wait = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms))
const type = (text: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input(), text)
    input().dispatchEvent(new Event('input', { bubbles: true }))
  })
const open = () => act(() => host.querySelector('button')!.click())

const onPick = vi.fn()
const pickers = {
  misiones: (props: { open: boolean; onClose: () => void }) => (
    <QuestPicker {...props} onPick={onPick} title="Añadir misión" description="Al final." />
  ),
  objetos: (props: { open: boolean; onClose: () => void }) => (
    <ItemPicker {...props} onPick={onPick} />
  ),
}

describe.each(Object.entries(pickers))('el selector de %s', (_name, picker) => {
  function Harness() {
    const [shown, setShown] = useState(false)
    return (
      <>
        <button onClick={() => setShown(true)}>Abrir</button>
        {picker({ open: shown, onClose: () => setShown(false) })}
      </>
    )
  }
  beforeEach(() => {
    act(() => root.render(<Harness />))
    open()
  })

  it('se abre modal, con el nombre de su título y el foco en el buscador', () => {
    expect(dialog()!.open).toBe(true)
    const title = document.getElementById(dialog()!.getAttribute('aria-labelledby')!)
    expect(title?.tagName).toBe('H2')
    expect(title?.textContent).toBeTruthy()
    expect(document.activeElement).toBe(input())
    expect(document.getElementById(input().getAttribute('aria-controls')!)?.role).toBe('listbox')
  })

  it.each([
    ['Escape', () => dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }))],
    ['un clic fuera', () => dialog()!.click()],
    ['su botón', () => dialog()!.querySelector<HTMLElement>('.ta-icon-btn')!.click()],
  ])('se cierra con %s, sale animado y vuelve con la búsqueda vacía', async (_how, close) => {
    type('dofus')
    act(() => dialog()!.querySelector('h2')!.click())
    expect(dialog()!.dataset.closing).toBeUndefined()
    act(() => void close())
    expect(dialog()!.dataset.closing).toBe('true')
    await wait(180)
    expect(dialog()).toBeNull()
    open()
    expect(input().value).toBe('')
  })
})

describe('el selector de objetos, a medio guardar', () => {
  it('cerrarlo corta el guardado y no elige nada', async () => {
    const item = { dofusId: 7, name: 'Piel de Rojiva', icon: null, level: 1, type: 'Piel' }
    const onClose = vi.fn()
    onPick.mockClear()
    act(() => root.render(<ItemPicker open onClose={onClose} onPick={onPick} />))
    answer = () => json({ items: [item] })
    type('piel')
    await wait(300)
    answer = () => new Promise(() => {})
    act(() => dialog()!.querySelector<HTMLElement>('[role="option"]')!.click())
    const saving = signals.at(-1)!
    expect(saving.aborted).toBe(false)
    act(() => void dialog()!.dispatchEvent(new Event('cancel', { cancelable: true })))
    expect(saving.aborted).toBe(true)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onPick).not.toHaveBeenCalled()
  })
})

describe('la confirmación de la cola de comentarios', () => {
  const box = () => host.querySelector('dialog')!
  const press = (scope: ParentNode, text: string) =>
    act(async () =>
      [...scope.querySelectorAll('button')].find((b) => b.textContent === text)!.click(),
    )
  beforeEach(async () => {
    block.mockReset().mockResolvedValue({ ok: false, error: 'unexpected' })
    act(() =>
      root.render(
        <CommentsQueue
          adminRoute="/admin"
          initialItems={[
            {
              id: 'a',
              memberId: 'm-a',
              authorName: 'Lin',
              authorHead: null,
              place: { before: 'en', name: '#1', path: null },
              body: 'Hola',
              when: 'hace 1 hora',
              status: 'published',
              hiddenBy: null,
              reports: 0,
              reasons: {},
              authorBlocked: false,
            },
          ]}
          tab="all"
        />,
      ),
    )
    await press(host.querySelector('li')!, 'Bloquear a Lin')
  })

  it('un clic fuera la cierra sin hacer nada y devuelve el foco', () => {
    expect(box().open).toBe(true)
    act(() => box().querySelector('p')!.click())
    expect(box().open).toBe(true)
    act(() => box().click())
    expect(box().open).toBe(false)
    expect(block).not.toHaveBeenCalled()
    expect(document.activeElement?.textContent).toBe('Bloquear a Lin')
  })

  it('se va con su texto puesto, y otro clic mientras sale no repite', async () => {
    const text = box().textContent
    expect(text).toContain('Lin')
    await press(box(), 'Bloquear a Lin')
    expect(box().open).toBe(false)
    expect(box().textContent).toBe(text)
    await press(box(), 'Bloquear a Lin')
    expect(block).toHaveBeenCalledTimes(1)
  })
})

describe('el velo del panel', () => {
  const dir = 'src/app/(payload)'
  const sheets = readdirSync(dir)
    .filter((file) => file.endsWith('.scss'))
    .map((file) => [file, readFileSync(`${dir}/${file}`, 'utf8')] as const)

  it('es uno para todos sus diálogos, en custom.scss', () => {
    const own = sheets.filter(([, css]) => /::backdrop[^{};]*\{[^}]*background/.test(css))
    expect(own.map(([file]) => file)).toEqual(['custom.scss'])
    expect(own[0]![1]).toContain('background: var(--ta-scrim);')
  })

  it('entra, sale y se quita con movimiento reducido', () => {
    const css = sheets.find(([file]) => file === 'custom.scss')![1]
    expect(css).toMatch(/@starting-style \{\s*dialog\[class\^='ta-'\]\[open\]::backdrop/)
    expect(css).toMatch(/dialog\[class\^='ta-'\]:not\(\[open\]\)::backdrop/)
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\) \{\s*dialog\[class\^='ta-'\]::backdrop \{\s*transition: none/,
    )
  })
})
