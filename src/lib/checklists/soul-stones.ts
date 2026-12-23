// Las piedras de alma con las que se captura un jefe para el Dofus Ocre, con el nivel más alto
// que guarda cada una: el efecto «Captura de almas de nivel N como máximo» de su objeto en
// DofusDB (9686 a 9690, tipo 83), comprobado el 2026-12-22. Las otras piedras del juego (la
// gargantuesca, la elemental, la reforzada y la demoníaca) son de una sola misión y ningún jefe
// de «La eterna cosecha» las pide.
export const SOUL_STONES = [
  { id: 'pequena', name: 'Piedra de alma pequeña', power: 50 },
  { id: 'mediana', name: 'Piedra de alma mediana', power: 100 },
  { id: 'grande', name: 'Piedra de alma grande', power: 150 },
  { id: 'enorme', name: 'Piedra de alma enorme', power: 190 },
  { id: 'gigantesca', name: 'Piedra de alma gigantesca', power: 1000 },
] as const

export type SoulStone = (typeof SOUL_STONES)[number]
export type SoulStoneId = SoulStone['id']

/** La piedra más pequeña que captura un alma de ese nivel; sin nivel, la que captura cualquiera. */
export function soulStone(level: number | null): SoulStone {
  const biggest = SOUL_STONES[SOUL_STONES.length - 1]
  if (level === null) return biggest
  return SOUL_STONES.find((stone) => level <= stone.power) ?? biggest
}
