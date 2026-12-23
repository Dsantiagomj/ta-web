import { boardButtonStrings as s } from './button-strings'
import type { PlaceSummary } from './types'

/** Lo que dice el botón de un paso o de una guía. */
export function buttonText(place: Omit<PlaceSummary, 'faces'> | undefined): string {
  if (place?.unread) return s.replied
  if (place?.mine) return s.mine
  if (!place?.count) return s.search
  return place.count === 1 ? s.one : s.many(place.count)
}
