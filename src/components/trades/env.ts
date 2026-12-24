import type { Character } from '@/lib/checklists/progress/character'
import type { Progress } from '@/lib/checklists/progress/store'

import type { Souls } from './souls'
import type { View } from './trades-url'
import type { TradeDetail, TradeSummary } from './types'
import type { Mine } from './use-trades'

/** Lo que necesitan todas las partes de los intercambios, en el panel y en su página. */
export type TradeEnv = {
  premium: boolean
  /** Con quién se cambia: el personaje activo de este navegador. */
  character: Character
  souls: Souls
  progress: Progress
  /** `null` si no llegó: las listas salen igual. */
  summary: TradeSummary | null
  mine: Mine
  view: View
  /** Cambia cuando algo cambió: las listas se piden otra vez sin quitar lo que se ve. */
  version: number
  /** Algo cambió por lo que se acaba de hacer aquí. */
  changed: () => void
  /** Enseña otra cosa; lo que no se dice queda como estaba. `first`, el cambio que ya llegó entero. */
  go: (next: Partial<View>, first?: TradeDetail) => void
  first: TradeDetail | undefined
  /** En la página, dónde está la lista de almas; el panel ya se abre sobre ella. */
  listHref?: string
  say: (text: string) => void
}
