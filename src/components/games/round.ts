import type { GameStart, Round } from '@/lib/games/protocol'
import type { Mode } from '@/lib/games/rules'

/** Lo que queda de una ronda en la lista del final. */
export type Row = { image: string; title: string; detail: string; points: number }

/** Una ronda en juego. Se monta de nuevo en cada una. */
export type RoundProps = GameStart & {
  mode: Mode
  last: boolean
  media: string
  onScored: (answer: { total: number; token?: string; round?: Round }, row: Row) => void
  onNext: () => void
  /** El reto va por otra ronda, o ya no hay sesión: se retoma donde esté. */
  onMoved: () => void
}

/** Pone el foco sin mover la página. */
export const focus = (el: HTMLElement | null) => el?.focus({ preventScroll: true })
