import type { OwnedSouls } from './souls-shown'

/** Cuántas se tienen de esta alma: 0 sin marcar, 1 marcada sin contador, o su contador. */
export function soulCount(p: OwnedSouls, id: number): number {
  if (!Object.hasOwn(p.souls, id)) return 0
  return (p.soulCounts && Object.hasOwn(p.soulCounts, id) ? p.soulCounts[id] : undefined) ?? 1
}
