import { dayAndMonth } from '@/lib/almanax/calendar'
import type { Offering } from '@/lib/almanax/plan'

import { plannerStrings as s } from './planner-strings'

/** Cuándo hace falta un objeto: «Hoy», «29 dic», «29 dic y 2 días más». */
export const offerWhen = ({ dates }: Offering, today: string): string =>
  s.when(dates[0] === today ? s.today : dayAndMonth(dates[0]!), dates.length - 1)
