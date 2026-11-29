// La numeración de la checklist de progresión (docs/research/checklist-progresion-numeracion.json):
// por cada paso del Markdown, su número, su clave estable y los pasos antiguos de los que viene.
// La clave es el número que tenía el paso cuando se importó por primera vez (o uno nuevo, de 301
// en adelante, para la segunda parte de un paso partido): va en `legacyNumber`, así que cada paso
// conserva su stepId (el progreso de quien lo marcó) aunque se renumere.
import type { ProgressionStop } from './progression-stops'
import type { StopOverride } from './progression-anchors'

export interface NumberingRow {
  step: number
  key: number
  /** Los pasos de la numeración anterior que forman este: el suyo y los que se le fusionaron. */
  from: number[]
}

/** La numeración leída y comprobada: un paso por número, en orden, y claves que no se repiten. */
export function parseNumbering(json: string, steps: number): NumberingRow[] {
  const rows = JSON.parse(json) as NumberingRow[]
  if (!Array.isArray(rows) || rows.length !== steps) {
    throw new Error(
      `La numeración tiene ${Array.isArray(rows) ? rows.length : 0} pasos y el Markdown ${steps}`,
    )
  }
  rows.forEach((row, index) => {
    if (row.step !== index + 1) throw new Error(`La numeración salta en el paso ${index + 1}`)
    if (!Number.isInteger(row.key) || row.key < 1) throw new Error(`Paso ${row.step} sin clave`)
  })
  const keys = new Set(rows.map((row) => row.key))
  if (keys.size !== rows.length) throw new Error('La numeración repite una clave')
  return rows
}

/** Las paradas a mano por número de paso; una con una clave que no está se dice. */
export function overridesByStep(
  stops: ProgressionStop[],
  rows: NumberingRow[],
): Map<number, StopOverride[]> {
  const byKey = new Map(rows.map((row) => [row.key, row.step]))
  const out = new Map<number, StopOverride[]>()
  for (const { step, quest, objective } of stops) {
    const n = byKey.get(step)
    if (n === undefined) throw new Error(`Parada a mano de un paso que no está: clave ${step}`)
    out.set(n, [...(out.get(n) ?? []), { quest, objective }])
  }
  return out
}
