// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { noteLength, parseNotesReply } from '@/components/game/notes/logic'
import { AccountButton } from '@/components/site/AccountButton'
import { CHARACTER_KEY, type Character } from '@/lib/checklists/progress/character'

// PREM-12, S1-S5, S7. Las notas en los pasos: la guía ISR deja `data-step` en cada paso y un
// hueco `[data-notes]` oculto; el menú de la cuenta (solo con sesión) trae la isla, que pide las
// notas de la cuenta a /api/notas y las pinta: son las mismas con cualquier personaje. El servidor tiene su prueba en
// tests/integration/member-notes.test.ts.
const startProgressSync = vi.hoisted(() => vi.fn())
vi.mock('@/lib/progress-sync/start', () => ({ startProgressSync }))
// Los trozos de Premium que esta prueba no mira: sin esto, llegaban al acabar y la rompían.
vi.mock('@/lib/offline/start', () => ({ startOffline: vi.fn() }))
vi.mock('@/components/game/resume-island', () => ({ startResume: vi.fn() }))
vi.mock('@/components/game/team-island', () => ({ startTeam: vi.fn() }))
vi.mock('@/components/game/quest-done-island', () => ({ startQuestDone: vi.fn() }))
// La ruta del App Router: el menú de la cuenta sigue montado al navegar entre páginas.
const route = vi.hoisted(() => ({ pathname: '/tranquilidad' }))
vi.mock('next/navigation', () => ({ usePathname: () => route.pathname }))
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const STEP_1 = 'aaaaaaaaaaaaaaaaaaaaaaa1'
const STEP_2 = 'aaaaaaaaaaaaaaaaaaaaaaa2'
const kiwi: Character = { id: 'kiwi-id', name: 'Kiwi', server: null, head: null, readOnly: false }
const lin: Character = { id: 'lin-id', name: 'Lin', server: null, head: null, readOnly: false }

const member = {
  signedIn: true as const,
  name: 'Mariana',
  avatar: null,
  plan: 'premium' as const,
  profiles: [],
}

type Reply = { notes: Record<string, string>; canWrite: boolean }
let notesReply: Reply
let putStatus: number
let fetchMock: ReturnType<typeof vi.fn>
let root: Root
let host: HTMLElement

/** La guía como la sirve el servidor: el hueco oculto bajo la cabecera y los pasos. */
function guidePage({ notes = true } = {}) {
  document.body.innerHTML = `
    <main>
      ${notes ? '<div class="qnotes" data-notes="42" hidden></div>' : ''}
      <ol>
        <li id="paso-1" class="qstep" data-step="${STEP_1}"><div class="qstep__body">Uno</div></li>
        <li id="paso-2" class="qstep" data-step="${STEP_2}"><div class="qstep__body">Dos</div></li>
        <li id="paso-3" class="qstep" data-step="3"><div class="qstep__body">Sin clave</div></li>
      </ol>
      ${notes ? '<section id="fin"><div class="qfin__note" data-notes-add hidden></div></section>' : ''}
    </main>`
}

const active = (id: string) =>
  localStorage.setItem(CHARACTER_KEY, JSON.stringify({ v: 1, active: id, list: [kiwi, lin] }))

async function mount() {
  fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (init?.method === 'PUT') {
      const body = JSON.parse(String(init.body)) as { step: string; text: string }
      if (putStatus !== 200) return Promise.resolve(new Response('{}', { status: putStatus }))
      return Promise.resolve(
        new Response(JSON.stringify({ step: body.step, text: body.text.trim() })),
      )
    }
    if (url.startsWith('/api/notas')) {
      return Promise.resolve(new Response(JSON.stringify({ guide: 42, ...notesReply })))
    }
    return Promise.resolve(new Response('{}'))
  })
  vi.stubGlobal('fetch', fetchMock)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(<AccountButton member={member} />))
  // La primera vez el import() de la isla tarda más que unas vueltas del bucle.
  if (document.querySelector('[data-notes]')) {
    await vi.waitFor(() => expect(notesCalls().length).toBeGreaterThan(0), { timeout: 5000 })
  }
  await settle()
}

/** Deja correr el import() de la isla y las respuestas de fetch. */
async function settle() {
  for (let i = 0; i < 5; i++) await act(() => new Promise((resolve) => setTimeout(resolve, 0)))
}

const notesCalls = () =>
  fetchMock.mock.calls.filter(([url]) => String(url).startsWith('/api/notas'))
const slot = () => document.querySelector<HTMLElement>('[data-notes]')!
const step = (n: number) => document.getElementById(`paso-${n}`)!
const endSlot = () => document.querySelector<HTMLElement>('[data-notes-add]')!
// El lápiz de un paso no lleva texto: su nombre es su aria-label.
const button = (scope: ParentNode, name: string) =>
  [...scope.querySelectorAll('button')].find(
    (b) => b.textContent?.trim() === name || b.getAttribute('aria-label') === name,
  )

function type(field: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!
  setter.call(field, value)
  field.dispatchEvent(new Event('input', { bubbles: true }))
}

async function write(scope: HTMLElement, open: string, text: string) {
  await act(async () => button(scope, open)!.click())
  const field = scope.querySelector('textarea')!
  await act(async () => type(field, text))
  return field
}

beforeEach(() => {
  document.body.innerHTML = ''
  localStorage.clear()
  startProgressSync.mockReset()
  route.pathname = '/tranquilidad'
  putStatus = 200
  notesReply = { notes: {}, canWrite: true }
})
afterEach(async () => {
  await act(async () => root?.unmount())
  vi.unstubAllGlobals()
})

describe('notas en los pasos (PREM-12)', () => {
  it('Premium: pide las notas de la cuenta, un lápiz en cada paso con clave y «Dejar una nota» en el final', async () => {
    guidePage()
    active('kiwi-id')
    await mount()
    expect(notesCalls()).toHaveLength(1)
    expect(String(notesCalls()[0]![0])).toBe('/api/notas?guide=42')
    // Sin nota de la guía, el botón vive en la tarjeta del final y el hueco de arriba sigue oculto.
    expect(slot().hidden).toBe(true)
    expect(endSlot().hidden).toBe(false)
    expect(button(endSlot(), 'Dejar una nota para la próxima vez')).toBeDefined()
    expect(button(step(1), 'Añadir nota')!.className).toContain('nt__pen')
    expect(button(step(2), 'Añadir nota')).toBeDefined()
    // Nada de la píldora de rayas del paso.
    expect(step(1).querySelector('.nt__add')).toBeNull()
    expect(step(2).querySelector('.nt__add')).toBeNull()
    // Un paso sin la clave de su bloque (una posición) no guarda nada.
    expect(step(3).querySelector('.nt')).toBeNull()
  })

  it('«Guardar» manda la nota del paso por su clave y la enseña con «Editar» y «Borrar»', async () => {
    guidePage()
    active('kiwi-id')
    await mount()
    await write(step(1), 'Añadir nota', '  Emmy está en la segunda planta.  ')
    expect(step(1).querySelector('.nt__h')!.textContent).toBe('Tu nota')
    await act(async () => button(step(1), 'Guardar')!.click())
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(put[0]).toBe('/api/notas')
    expect(JSON.parse(String(put[1].body))).toEqual({
      guide: 42,
      step: STEP_1,
      text: '  Emmy está en la segunda planta.  ',
    })
    expect(step(1).querySelector('.nt__txt')!.textContent).toBe('Emmy está en la segunda planta.')
    expect(button(step(1), 'Editar')).toBeDefined()
    expect(document.activeElement).toBe(button(step(1), 'Editar'))
  })

  // Sin `keepalive`, recargar o cerrar antes de la respuesta corta la petición y la nota se pierde.
  it('guardar y borrar terminan aunque la página se recargue o se cierre', async () => {
    notesReply = { notes: { [STEP_2]: 'Vieja.' }, canWrite: true }
    guidePage()
    active('kiwi-id')
    await mount()
    await write(step(1), 'Añadir nota', 'Llevar pociones.')
    await act(async () => button(step(1), 'Guardar')!.click())
    await act(async () => button(step(2), 'Borrar')!.click())
    const puts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT')
    expect(puts.map(([, init]) => init.keepalive)).toEqual([true, true])
  })

  it('«Borrar» manda el texto vacío y vuelve «Añadir nota»', async () => {
    notesReply = { notes: { [STEP_1]: 'Vieja.' }, canWrite: true }
    guidePage()
    active('kiwi-id')
    await mount()
    await act(async () => button(step(1), 'Borrar')!.click())
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
    expect(JSON.parse(String(put[1].body))).toMatchObject({ step: STEP_1, text: '' })
    expect(step(1).querySelector('.nt__txt')).toBeNull()
    expect(document.activeElement).toBe(button(step(1), 'Añadir nota'))
  })

  it('«Cancelar» y Escape cierran sin guardar', async () => {
    guidePage()
    active('kiwi-id')
    await mount()
    await write(step(1), 'Añadir nota', 'Algo')
    await act(async () => button(step(1), 'Cancelar')!.click())
    expect(step(1).querySelector('textarea')).toBeNull()
    const field = await write(step(2), 'Añadir nota', 'Otra')
    await act(async () =>
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    )
    expect(step(2).querySelector('textarea')).toBeNull()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT')).toBe(false)
  })

  it('más de 500 caracteres no se guardan: el contador lo marca y «Guardar» se apaga', async () => {
    guidePage()
    active('kiwi-id')
    await mount()
    await write(step(1), 'Añadir nota', 'a'.repeat(501))
    expect(step(1).querySelector('.nt__count')!.textContent).toBe('501 / 500')
    expect(step(1).querySelector('.nt__count')!.hasAttribute('data-over')).toBe(true)
    expect(button(step(1), 'Guardar')!.disabled).toBe(true)
  })

  it('si no se guarda, lo dice y deja el texto para reintentar', async () => {
    putStatus = 500
    guidePage()
    active('kiwi-id')
    await mount()
    await write(step(1), 'Añadir nota', 'Algo')
    await act(async () => button(step(1), 'Guardar')!.click())
    expect(step(1).querySelector('[role="alert"]')!.textContent).toBe(
      'No se pudo guardar la nota. Inténtalo de nuevo.',
    )
    expect(step(1).querySelector('textarea')!.value).toBe('Algo')
  })

  it('cuenta gratis: ninguna línea con candado y nada en los pasos ni en el final', async () => {
    notesReply = { notes: {}, canWrite: false }
    guidePage()
    active('kiwi-id')
    await mount()
    expect(document.querySelector('.nt-lock')).toBeNull()
    expect(slot().hidden).toBe(true)
    expect(endSlot().hidden).toBe(true)
    expect(step(1).querySelector('.nt')!.childElementCount).toBe(0)
    expect(step(2).querySelector('.nt')!.childElementCount).toBe(0)
  })

  it('con una nota de la guía, se lee bajo la cabecera y el final no ofrece otra', async () => {
    notesReply = { notes: { guia: 'Hacerla con Lin.' }, canWrite: true }
    guidePage()
    active('kiwi-id')
    await mount()
    expect(slot().hidden).toBe(false)
    expect(slot().querySelector('.nt__txt')!.textContent).toBe('Hacerla con Lin.')
    expect(endSlot().hidden).toBe(true)
  })

  it('la nota de un paso es una línea fina bajo su texto, no una tarjeta', async () => {
    notesReply = { notes: { [STEP_2]: 'Llevar pociones.' }, canWrite: true }
    guidePage()
    active('lin-id')
    await mount()
    const line = step(2).querySelector('.nt__line')!
    expect(line.querySelector('.nt__txt')!.textContent).toBe('Llevar pociones.')
    expect(step(2).querySelector('.nt__card')).toBeNull()
    expect(button(step(2), 'Editar')).toBeDefined()
    // Con nota, el lápiz sobra: se edita desde la línea.
    expect(step(2).querySelector('.nt__pen')).toBeNull()
  })

  it('Premium terminado: las notas se leen con un candado y no se cambian', async () => {
    notesReply = { notes: { [STEP_2]: 'Llevar pociones.' }, canWrite: false }
    guidePage()
    active('kiwi-id')
    await mount()
    expect(step(2).querySelector('.nt__txt')!.textContent).toBe('Llevar pociones.')
    expect(step(2).querySelector('.nt__ro button')!.getAttribute('aria-label')).toBe(
      'Bloqueado: sin Premium puedes leer tus notas, pero no cambiarlas.',
    )
    expect(button(step(2), 'Editar')).toBeUndefined()
    expect(button(step(1), 'Añadir nota')).toBeUndefined()
    // Sin nota de la guía, el hueco de arriba y el del final siguen ocultos.
    expect(slot().hidden).toBe(true)
    expect(endSlot().hidden).toBe(true)
  })

  it('cambiar de personaje no las cambia ni las vuelve a pedir, y no pierde lo que se escribe', async () => {
    notesReply = { notes: { [STEP_2]: 'Llevar pociones.', guia: 'De noche.' }, canWrite: true }
    guidePage()
    active('kiwi-id')
    await mount()
    await write(step(1), 'Añadir nota', 'A medias')
    await act(async () => {
      active('lin-id')
      window.dispatchEvent(new StorageEvent('storage', { key: CHARACTER_KEY }))
    })
    await settle()
    expect(notesCalls()).toHaveLength(1)
    expect(step(2).querySelector('.nt__txt')!.textContent).toBe('Llevar pociones.')
    expect(step(2).querySelector('.nt__h')!.textContent).toBe('Tu nota')
    expect(slot().querySelector('.nt__h')!.textContent).toBe('Tu nota de la guía')
    expect(step(1).querySelector('textarea')!.value).toBe('A medias')
  })

  // Las notas de varios personajes en un mismo paso se juntaron en una, que puede pasar del tope.
  it('una nota de más de 500 caracteres se ve entera y solo se guarda al acortarla', async () => {
    const long = `${'a'.repeat(400)}\n\n${'b'.repeat(400)}`
    notesReply = { notes: { [STEP_1]: long }, canWrite: true }
    guidePage()
    active('kiwi-id')
    await mount()
    expect(step(1).querySelector('.nt__txt')!.textContent).toBe(long)
    await act(async () => button(step(1), 'Editar')!.click())
    const field = step(1).querySelector('textarea')!
    expect(field.value).toBe(long)
    expect(step(1).querySelector('.nt__count')!.textContent).toBe('802 / 500')
    expect(button(step(1), 'Guardar')!.disabled).toBe(true)
    await act(async () => type(field, 'Corta.'))
    expect(button(step(1), 'Guardar')!.disabled).toBe(false)
    await act(async () => button(step(1), 'Guardar')!.click())
    expect(step(1).querySelector('.nt__txt')!.textContent).toBe('Corta.')
  })

  it('con las notas al tope, lo dice', async () => {
    putStatus = 413
    guidePage()
    active('kiwi-id')
    await mount()
    await write(step(1), 'Añadir nota', 'Una más')
    await act(async () => button(step(1), 'Guardar')!.click())
    expect(step(1).querySelector('[role="alert"]')!.textContent).toBe(
      'Ya tienes demasiadas notas. Borra alguna para añadir otra.',
    )
  })

  it('al navegar sin recargar a otra guía, las notas son las de la nueva', async () => {
    // Se entra por una página sin guía (la portada) y se navega a una guía con un enlace.
    guidePage({ notes: false })
    route.pathname = '/'
    active('kiwi-id')
    await mount()
    expect(notesCalls()).toHaveLength(0)
    document.querySelector('main')!.outerHTML = ''
    const next = document.createElement('div')
    next.innerHTML = `<main><div class="qnotes" data-notes="77" hidden></div>
      <ol><li id="paso-1" class="qstep" data-step="${STEP_1}"><div class="qstep__body">Uno</div></li></ol></main>`
    document.body.prepend(next.firstElementChild!)
    route.pathname = '/otra-guia'
    await act(async () => root.render(<AccountButton member={member} />))
    await vi.waitFor(() => expect(notesCalls().length).toBeGreaterThan(0), { timeout: 5000 })
    await settle()
    expect(String(notesCalls().at(-1)![0])).toBe('/api/notas?guide=77')
    expect(button(step(1), 'Añadir nota')).toBeDefined()
    expect(slot().hidden).toBe(false)
  })

  it('una página sin el hueco de notas no pide notas', async () => {
    guidePage({ notes: false })
    active('kiwi-id')
    await mount()
    expect(notesCalls()).toHaveLength(0)
    expect(step(1).querySelector('.nt')).toBeNull()
  })

  it('al cerrar sesión (el botón se va) quita los huecos de los pasos y oculta el de la guía', async () => {
    guidePage()
    active('kiwi-id')
    await mount()
    await act(async () => root.unmount())
    expect(step(1).querySelector('.nt')).toBeNull()
    expect(slot().hidden).toBe(true)
  })
})

describe('reglas de la isla de notas', () => {
  it('cuenta caracteres como el servidor: un emoji es uno', () => {
    expect(noteLength('🐉 ok')).toBe(4)
  })

  it('descarta respuestas sin forma y textos que no son cadena', () => {
    expect(parseNotesReply(null)).toBeNull()
    expect(parseNotesReply({ canWrite: true })).toBeNull()
    expect(parseNotesReply({ notes: { a: 'x', b: 3 }, canWrite: 'yes' })).toEqual({
      notes: { a: 'x' },
      canWrite: false,
    })
  })
})
