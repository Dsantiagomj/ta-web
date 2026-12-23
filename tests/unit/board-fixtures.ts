import type { BoardPost } from '@/components/board/types'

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
