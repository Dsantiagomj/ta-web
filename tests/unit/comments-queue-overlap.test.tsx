// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { QueueItem } from '@/lib/admin/comments-queue'

// Revisión de la release 1.15: dos acciones en filas distintas a la vez. La que acababa
// segunda aplicaba su cambio sobre la lista de cuando se pulsó y deshacía la otra en pantalla.
type Result = { ok: true; postDeleted?: boolean } | { ok: false; error: 'unexpected' | 'not_found' }
const pending = new Map<string, (result: Result) => void>()
const boardAction = vi.hoisted(() => vi.fn())
const refresh = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('@/components/admin/comments/actions', () => ({
  moderateCommentAction: ({ commentId }: { commentId: string }) =>
    new Promise<Result>((resolve) => pending.set(commentId, resolve)),
  moderateBoardAction: boardAction,
  moderateTradeAction: vi.fn(),
  blockMemberAction: vi.fn(),
  unblockMemberAction: vi.fn(),
}))

const item = (id: string, memberId: string, authorName: string): QueueItem => ({
  id,
  memberId,
  authorName,
  authorHead: null,
  place: { before: 'en', name: '#1', path: null },
  body: `Comentario de ${authorName}`,
  when: 'hace 1 hora',
  status: 'published',
  hiddenBy: null,
  reports: 0,
  reasons: {},
  authorBlocked: false,
})

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  pending.clear()
  refresh.mockClear()
})

const rowButtons = (name: string) => {
  const row = [...host.querySelectorAll('li')].find((li) => li.textContent?.includes(name))
  return [...(row?.querySelectorAll('button') ?? [])].map((b) => b.textContent)
}

describe('CommentsQueue', () => {
  it('dos acciones solapadas en filas distintas no se pisan', async () => {
    const { CommentsQueue } = await import('@/components/admin/comments/CommentsQueue')
    await act(async () =>
      root.render(
        <CommentsQueue
          initialItems={[item('a', 'm-a', 'Lin'), item('b', 'm-b', 'Yugo')]}
          tab="all"
          adminRoute="/admin"
        />,
      ),
    )
    const hide = (name: string) =>
      [...host.querySelectorAll('li')]
        .find((li) => li.textContent?.includes(name))
        ?.querySelector('button') as HTMLButtonElement
    await act(async () => hide('Lin').click())
    await act(async () => hide('Yugo').click())
    await act(async () => pending.get('b')!({ ok: true }))
    await act(async () => pending.get('a')!({ ok: true }))

    expect(rowButtons('Lin')[0]).toBe('Volver a mostrar')
    expect(rowButtons('Yugo')[0]).toBe('Volver a mostrar')
  })
  describe('con lo del tablero (C1)', () => {
    const boardItem = (kind: 'post' | 'message', id: string, name: string): QueueItem => ({
      ...item(id, `m-${id}`, name),
      reports: 1,
      board: { kind, postId: 'p1', gone: null, around: [] },
    })
    const press = async (scope: ParentNode, text: string) => {
      const button = [...scope.querySelectorAll('button')].find((b) => b.textContent === text)
      await act(async () => button!.click())
    }
    const rowOf = (name: string) =>
      [...host.querySelectorAll('li')].find((li) => li.textContent?.includes(name))!
    const show = async () => {
      vi.stubGlobal('matchMedia', () => ({ matches: true }))
      const { CommentsQueue } = await import('@/components/admin/comments/CommentsQueue')
      await act(async () =>
        root.render(
          <CommentsQueue
            initialItems={[boardItem('post', 'p1', 'Lin'), boardItem('message', 'b1', 'Yugo')]}
            tab="reported"
            adminRoute="/admin"
            boardOn
          />,
        ),
      )
    }
    afterEach(() => {
      boardAction.mockReset()
      vi.unstubAllGlobals()
    })

    it('llama a la acción del tablero, no a la de los comentarios', async () => {
      await show()
      boardAction.mockResolvedValue({ ok: true, postDeleted: false })
      await press(rowOf('Yugo'), 'Está bien, dejarlo')
      expect(boardAction).toHaveBeenCalledWith({ kind: 'message', id: 'b1', action: 'keep' })
      expect(pending.size).toBe(0)
      expect(rowOf('Yugo')).toBeUndefined()
      expect(rowOf('Lin')).toBeDefined()
      // Los números de las pestañas y del menú los pone el servidor.
      expect(refresh).toHaveBeenCalledOnce()
    })

    it('borrar el anuncio avisa de que se lleva la conversación, y se la lleva', async () => {
      await show()
      boardAction.mockResolvedValue({ ok: true, postDeleted: true })
      await press(rowOf('Lin'), 'Borrar')
      expect(boardAction).not.toHaveBeenCalled()
      const dialog = host.querySelector('dialog')!
      expect(dialog.textContent).toContain('toda su conversación')
      await press(dialog, 'Borrar')
      expect(boardAction).toHaveBeenCalledWith({ kind: 'post', id: 'p1', action: 'delete' })
      expect(host.querySelectorAll('li')).toHaveLength(0)
    })

    it('si ya no está, lo dice y la fila se queda', async () => {
      await show()
      boardAction.mockResolvedValue({ ok: false, error: 'not_found' })
      await press(rowOf('Yugo'), 'Ocultar')
      expect(host.querySelector('[role=alert]')?.textContent).toContain('ya no existe o cambió')
      expect(refresh).not.toHaveBeenCalled()
      expect(rowOf('Yugo')).toBeDefined()
    })
  })
})
