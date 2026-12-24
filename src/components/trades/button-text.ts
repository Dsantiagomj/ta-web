import { tradeButtonStrings as s } from './button-strings'
import type { TradeSummary } from './types'

/** Lo que dice el botón: lo que hay que contestar, con quién se encaja o qué abre. */
export function buttonText(summary: TradeSummary | null, premium: boolean): string {
  if (!summary) return s.title
  const { waiting, fits } = summary
  if (waiting.count > 0) return waiting.count === 1 ? s.due.one : s.due.many(waiting.count)
  if (fits === 0) return s.title
  const kind = premium ? s.fits : s.gets
  return fits === 1 ? kind.one : kind.many(fits)
}
