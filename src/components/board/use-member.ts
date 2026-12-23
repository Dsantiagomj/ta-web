import { useState } from 'react'

import type { MeProfile } from '@/lib/site/me'

import { charactersOf } from './logic'
import type { BoardMember, Learned } from './types'

/** Quien mira el tablero, con lo que se va sabiendo de sus personajes al escribir. */
export function useBoardMember(
  premium: boolean,
  profiles: MeProfile[],
  levels: Record<string, number>,
): BoardMember {
  const [learned, setLearned] = useState<Record<string, Learned>>({})
  return {
    premium,
    characters: charactersOf(profiles, levels).map((one) => ({ ...one, ...learned[one.id] })),
    learn: (id, more) => setLearned((before) => ({ ...before, [id]: { ...before[id], ...more } })),
  }
}
