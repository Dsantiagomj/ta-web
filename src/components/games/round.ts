import type { GameStart } from '@/lib/games/protocol'

/** Lo que queda de una ronda en la lista del final. */
export type Row = { image: string; title: string; detail: string; points: number }

/** Una ronda en juego. Se monta de nuevo en cada una. */
export type RoundProps = GameStart & {
  at: number
  /** Los puntos de la partida, con los de esta ronda en cuanto se responde. */
  total: number
  last: boolean
  media: string
  onScored: (answer: { total: number } & Partial<GameStart>, row: Row) => void
  onNext: () => void
}

/** Pone el foco sin mover la página. */
export const focus = (el: HTMLElement | null) => el?.focus({ preventScroll: true })
