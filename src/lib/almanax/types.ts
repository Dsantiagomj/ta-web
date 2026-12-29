import type { ImageAsset } from '@/components/ui/types'

import type { BonusGroup } from './bonus-groups'

/** Un día del Almanax como lo enseña la web. */
export interface AlmanaxDay {
  /** `2027-01-08`: empieza a medianoche en París. */
  date: string
  /** El nombre del bonus: «Botín». */
  type: string
  group: BonusGroup
  /** Qué da. */
  bonus: string
  item: string
  icon: ImageAsset | null
  quantity: number
  kamas: number
}

/** Lo que lleva la página: desde hoy, los días que se ven al llegar. */
export interface AlmanaxData {
  /** Hoy en París cuando se generó la página. */
  today: string
  days: AlmanaxDay[]
  /** El último día que se sabe; `null` si no hay ninguno. */
  last: string | null
}
