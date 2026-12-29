// Qué se hace para conseguir un Dofus, en una línea: la dicen el índice y su guía. Código puro.

import { dofusIndexStrings as i, dofusPageStrings as s } from './strings'

/** «9 misiones en 1 logro»; sin misiones, los logros; una guía escrita, su paso a paso. */
export function dofusWork({ achievements, quests }: { achievements: number; quests: number }) {
  if (quests && achievements) return i.work(s.quests(quests), s.achievements(achievements))
  if (quests) return s.quests(quests)
  return achievements ? s.achievements(achievements) : s.body
}
