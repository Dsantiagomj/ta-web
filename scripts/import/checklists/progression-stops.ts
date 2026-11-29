// Las paradas de la checklist de progresión que el texto dice pero que no se pueden casar solas
// con un objetivo de la misión, porque nombran algo que el objetivo no lleva (una zona, un botín,
// un paso a medias). Cada una va por la clave del paso (su `key` en
// docs/research/checklist-progresion-numeracion.json), la misión por su ID de DofusDB y el
// objetivo por su índice en los objetivos de la misión (el primero sin hacer). `objective: null`
// hace la misión entera en ese paso. El resto de paradas sale del texto (progression-anchors.ts).
export interface ProgressionStop {
  step: number
  quest: number
  objective: number | null
  /** Lo que dice el texto y el objetivo que le toca, para quien lo revise. */
  why: string
}

export const PROGRESSION_STOPS: ProgressionStop[] = []
