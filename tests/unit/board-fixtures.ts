import type { BoardPost, Conversation, ThreadMessage } from '@/components/board/types'

/** Un anuncio como lo da /api/tablero, para las pruebas de las islas. */
export const boardPost = (over: Partial<BoardPost> = {}): BoardPost => ({
  id: 'a1',
  target: {
    kind: 'dungeon',
    ref: '104',
    name: 'Rey Nidas',
    boss: 'Rey Nidas',
    level: 200,
    places: [
      {
        kind: 'step',
        checklist: 'Nebuloso',
        step: 9,
        name: 'El rey y yo',
        href: '/checklist-nebuloso#paso-9',
      },
    ],
  },
  author: {
    id: 'kiwi',
    name: 'Kiwi',
    breed: 'Pandawa',
    head: '/img/game/cabezas/pandawa-mujer.webp',
    level: 200,
  },
  server: 'Tal Kasha',
  level: 200,
  needed: 3,
  missing: 2,
  joined: [{ id: 'bruma', name: 'Bruma', breed: 'Sadida', head: null, level: 198 }],
  waiting: [],
  body: 'Llevo el pandawa para mover al jefe.',
  state: 'open',
  createdAt: '2026-12-23T10:00:00.000Z',
  expiresAt: new Date(Date.now() + 71 * 60 * 60_000).toISOString(),
  mine: false,
  inside: false,
  unread: false,
  replied: false,
  reported: false,
  ...over,
})

/** Un mensaje de Bruma, salvo que se diga otra cosa. */
export const boardMessage = (over: Partial<ThreadMessage> = {}): ThreadMessage => ({
  id: 'm1',
  author: { id: 'bruma', name: 'Bruma', breed: 'Sadida', head: null, level: 198 },
  body: 'Yo puedo hoy desde las 22 h.',
  createdAt: '2026-12-23T11:00:00.000Z',
  mine: false,
  reported: false,
  ...over,
})

export const boardConversation = (over: Partial<Conversation> = {}): Conversation => ({
  messages: [boardMessage()],
  before: null,
  joined: [],
  left: [],
  removed: false,
  asked: false,
  lastReadAt: '2026-12-23T12:00:00.000Z',
  ...over,
})
