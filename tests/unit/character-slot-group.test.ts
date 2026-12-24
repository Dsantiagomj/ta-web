// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest'

import { startCharacterUi } from '@/components/checklist/character-ui'
import { startGroup } from '@/components/checklist/group-ui'
import { writeCharacters, type Character } from '@/lib/checklists/progress/character'

// El botón del grupo va dentro de «Progreso de» (group-mount.ts), que se descarga aparte y aquí
// llega después que el grupo. En su propio archivo: un módulo ya cargado no vuelve a pedirse.

const download = vi.hoisted(() => {
  let arrive = () => {}
  const done = new Promise<void>((resolve) => (arrive = resolve))
  return { done, arrive: () => arrive() }
})
vi.mock('@/components/checklist/character-chip', async (original) => {
  await download.done
  return original()
})

const $ = (selector: string) => document.querySelector<HTMLElement>(selector)
const person = (id: string, name: string): Character => ({
  id,
  name,
  server: null,
  head: null,
  readOnly: false,
})

it('entra en el sitio de «Progreso de» y no pierde el foco cuando llega el selector', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json({ premium: true, group: null }))),
  )
  const list = [person('lin', 'Lin'), person('kiwi', 'Kiwi')]
  writeCharacters(localStorage, { v: 1, active: 'lin', list })
  document.body.innerHTML = '<div class="ck-head"><div><h1>Checklist</h1></div></div>'
  const ui = startCharacterUi({ onUnhandled() {} })
  const group = startGroup({ checklistId: 7, stepIds: ['s1'], refilter() {} })
  await vi.waitFor(() => expect($('[data-gr-btn]')).not.toBeNull())
  const button = $('[data-gr-btn]')!
  expect($('.ck-chip')).toBeNull()
  expect(button.closest('.ck-who')).not.toBeNull()
  expect($('.gr-who')).toBeNull()
  button.focus()

  download.arrive()
  await vi.waitFor(() => expect($('.ck-chip')).not.toBeNull())
  // El aviso del cambio en la cabecera llega después.
  await new Promise((done) => setTimeout(done, 20))
  expect(document.activeElement).toBe(button)
  // El selector va delante del botón, como cuando llega primero.
  const order = $('.ck-chip')!.compareDocumentPosition(button)
  expect(order & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

  group.destroy()
  ui.destroy()
  expect($('.ck-who')).toBeNull()
  vi.unstubAllGlobals()
})
