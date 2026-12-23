// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { QueueItem } from '@/lib/admin/comments-queue'

// Revisión de la release 1.15: dos acciones en filas distintas a la vez. La que acababa
// segunda aplicaba su cambio sobre la lista de cuando se pulsó y deshacía la otra en pantalla.
type Result = { ok: true } | { ok: false; error: 'unexpected' }
const pending = new Map<string, (result: Result) => void>()
vi.mock('@/components/admin/comments/actions', () => ({
  moderateCommentAction: ({ commentId }: { commentId: string }) =>
    new Promise<Result>((resolve) => pending.set(commentId, resolve)),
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
})
