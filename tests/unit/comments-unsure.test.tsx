// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CommentsIsland } from '@/components/game/comments/CommentsIsland'

// Un miembro con la sesión puesta cuando falla lo suyo: los comentarios públicos se quedan a la
// vista y solo cambia la caja de arriba, que no le invita a entrar.
const OWN = '/api/comentarios/miembro?guide=1'
const PUBLIC = '/api/comentarios?guide=1'
const lin = { name: 'Lin', head: null }
const comment = (id: string, mine: boolean) => ({
  id,
  author: lin,
  body: `Comentario ${id}`,
  createdAt: new Date().toISOString(),
  editedAt: null,
  mine,
  editable: mine,
  reported: false,
})
const page = (viewer: object, mine: boolean, next: string | null = null) => ({
  status: 200,
  data: { comments: [comment('c1', mine)], next, viewer },
})
const own = page({ signedIn: true, canWrite: true, author: lin }, true)
const failed = { status: 500, data: null }

let answers: Record<string, unknown>
const call = vi.hoisted(() => vi.fn())
vi.mock('@/components/game/comments/call', () => ({ call }))
vi.mock('@/components/game/comments/thread', async (original) => ({
  ...(await original<typeof import('@/components/game/comments/thread')>()),
  isMember: async () => null,
}))

let host: HTMLDivElement
let root: Root
const text = () => host.textContent ?? ''
const button = (name: string) =>
  [...host.querySelectorAll('button')].find((b) => b.textContent === name)
const open = () => act(async () => root.render(<CommentsIsland guideId={1} />))
const press = (name: string) => act(async () => button(name)!.click())

beforeEach(() => {
  call.mockReset()
  call.mockImplementation(async (url: string) => answers[url])
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

describe('un miembro sin personaje', () => {
  const nobody = page({ signedIn: true, canWrite: true, author: null }, false)
  const link = () => host.querySelector<HTMLAnchorElement>('.cmt-gate a')

  it('lee los comentarios y, en vez de la caja, ve cómo crearlo y volver aquí', async () => {
    history.replaceState(null, '', '/pan-de-trigo')
    answers = { [OWN]: nobody }
    await open()
    expect(text()).toContain('Comentario c1')
    expect(host.querySelector('textarea')).toBeNull()
    expect(host.querySelector('.cmt-gate')?.textContent).toBe(
      'Crea tu personaje para comentar. Tus comentarios salen con su nombre, no con el de tu cuenta.Crear mi personaje',
    )
    expect(link()?.getAttribute('href')).toBe(
      '/cuenta/bienvenida?next=%2Fpan-de-trigo%23comentarios',
    )
  })

  it('si se queda sin él con la guía abierta, al publicar sale el mismo aviso', async () => {
    answers = {
      [OWN]: own,
      '/api/comentarios': { status: 409, data: { error: 'character_required' } },
    }
    await open()
    const field = host.querySelector('textarea')!
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
        field,
        'Llevad pan.',
      )
      field.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await press('Publicar')
    expect(host.querySelector('textarea')).toBeNull()
    expect(link()?.textContent).toBe('Crear mi personaje')
  })
})

describe('si falla lo del miembro', () => {
  it('se leen los comentarios y la caja dice que no se comprobó la cuenta', async () => {
    answers = { [OWN]: failed, [PUBLIC]: page({ signedIn: false }, false) }
    await open()
    expect(text()).toContain('Comentario c1')
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      'No pudimos comprobar tu cuenta.Reintentar',
    )
    expect(text()).not.toContain('Entra para comentar')
    expect(text()).not.toContain('No se pudieron cargar los comentarios.')
  })

  it('al reintentar llega lo suyo, sin quitar la lista mientras tanto, y el foco pasa a ella', async () => {
    answers = { [OWN]: failed, [PUBLIC]: page({ signedIn: false }, false) }
    await open()
    let answer!: (value: unknown) => void
    call.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
    await press('Reintentar')
    expect(text()).toContain('Comentario c1')
    await act(async () => answer(own))
    expect(host.querySelector('[role="alert"]')).toBeNull()
    expect(host.querySelector('textarea')).not.toBeNull()
    // El comentario es el suyo: con lo público no tenía menú.
    expect(host.querySelector('#cmt-menu-c1')).not.toBeNull()
    expect(host.querySelectorAll('.cmt-list > li')).toHaveLength(1)
    expect(document.activeElement).toBe(host.querySelector('.cmt-list'))
  })

  it('si vuelve a fallar todo, lo que se leía sigue ahí', async () => {
    answers = { [OWN]: failed, [PUBLIC]: page({ signedIn: false }, false) }
    await open()
    answers = { [OWN]: failed, [PUBLIC]: failed }
    await press('Reintentar')
    expect(text()).toContain('Comentario c1')
    expect(button('Reintentar')).toBeDefined()
  })

  it('«Ver más» sigue con los públicos', async () => {
    answers = {
      [OWN]: failed,
      [PUBLIC]: page({ signedIn: false }, false, 'c'),
      [`${PUBLIC}&before=c`]: {
        status: 200,
        data: { comments: [comment('c2', false)], next: null, viewer: { signedIn: false } },
      },
    }
    await open()
    await press('Ver más comentarios')
    expect(text()).toContain('Comentario c2')
    expect(text()).toContain('No pudimos comprobar tu cuenta.')
    expect(text()).not.toContain('Entra para comentar')
  })

  it('si fallan también los públicos, lo dice', async () => {
    answers = { [OWN]: failed, [PUBLIC]: failed }
    await open()
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(
      'No se pudieron cargar los comentarios.Reintentar',
    )
    expect(text()).not.toContain('No pudimos comprobar tu cuenta.')
  })
})
