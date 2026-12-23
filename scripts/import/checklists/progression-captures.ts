// En qué paso de la checklist de progresión se captura cada jefe de «La eterna cosecha». Leído
// del texto de cada paso el 2026-12-22: solo donde se pasa la mazmorra, no donde una misión la
// pide («pide el Territorio Ancestral») y otro paso la cierra. Una mazmorra que se repite (el
// Roble Blando) sale en cada pasada. Captura de Almas se aprende tras el Kwoknan (paso 34):
// antes no se pide ninguna, y los jefes que ya se pasaron se capturan al volver, en ese paso.
// Desde que se entrega el Ocre (paso 229) tampoco: ese paso manda capturar las almas que falten,
// también las del Bworker y el Gran Ugah, que la ruta pasa después.
// Código puro: lo prueba tests/unit.

export interface CaptureEntry {
  n: number
  /** Lo que tiene que decir el paso: si no, la lista de pasos cambió y no se escribe nada. */
  says: string
  /** Los jefes que se capturan, por su ID de DofusDB. */
  bosses: number[]
}

const at = (n: number, says: string, ...bosses: number[]): CaptureEntry => ({ n, says, bosses })

export const PROGRESSION_CAPTURES: CaptureEntry[] = [
  at(34, 'Girasol Hambriento, Jalató Real, Mob Lasponja', 799, 147, 928),
  at(35, 'Mazmorra de los Escarahojas', 797),
  at(39, 'Mazmorra de los Bworks', 792),
  at(40, 'Mazmorra de las Larvas', 457),
  at(41, 'Refugio Silvestre', 7197),
  at(46, "Gruta Grut'Hesqua", 1027),
  at(47, 'Enclave de los Blops', 1184, 1185, 1186, 1187),
  at(53, 'Castillo del Wey Wabbit', 180),
  at(55, 'La Gelexta Dimensión', 58, 85, 86, 430),
  at(59, 'Cala del Arca de Otomai', 1051),
  at(61, 'Picos Rocosos de los Crujidores', 669),
  at(76, 'Carpa de los Magik Riktus', 4860),
  at(81, 'Guarida de Lasoberaña', 3996),
  at(83, 'Territorio Ancestral', 173),
  at(89, 'Antro del Dragocerdo', 113),
  at(91, 'Cueva del Trankitronko', 670),
  at(96, 'Guarida del Maxilubo', 232),
  at(102, 'Árbol de Moon', 226),
  at(111, 'Despensa de la Rata Blanca', 940),
  at(112, 'Raratonera de la Rata Negra', 939),
  at(119, 'Bambusería de Kodámade', 6326),
  at(122, 'Biblioteca del Maestro Cuerbok', 289),
  at(129, 'Centro del Laberinto del Minotauroro', 121),
  at(130, 'Tofullinero Real', 382),
  at(131, 'Boca del Rasgabola', 1071),
  at(132, 'Pajarera de Thor Pestruz', 3618),
  at(133, 'Antro del Blop Multicolor Real', 1188),
  at(144, 'Antro de Cocabulia', 854),
  at(145, 'Guarida de Skonk', 780),
  at(154, 'Taller de Tanukui San', 6218),
  at(168, 'Claro del Roble Blando', 257),
  at(173, 'Laboratorio del Tynril', 1072, 1085, 1086, 1087),
  at(174, 'Fábrica de Fux Artificiales', 6249),
  at(176, 'mazmorra de Hanshi', 6212),
  at(177, 'Claro del Roble Blando', 257),
  at(186, 'Guarida de Sfinter Cell', 943),
  at(188, 'Hell Mina', 107),
  at(191, 'Canopea del Kimbo', 1045),
  at(201, 'Sala del Minotot', 827),
]

export interface CaptureStep {
  segments?: { text?: string | null }[] | null
  captures?: unknown[] | null
}

export interface CapturePlan {
  /** El índice de cada paso que se rellena y sus monstruos, por su ID en Payload. */
  fill: Map<number, number[]>
  /** Los pasos que ya tienen almas: son de Torre y no se tocan. */
  kept: number[]
  /** Por qué no se puede escribir nada. */
  problems: string[]
}

/** Qué se escribiría en los pasos de la checklist. `monsters`: ID de DofusDB → ID en Payload. */
export function planCaptures(
  steps: CaptureStep[],
  monsters: Map<number, number>,
  entries: CaptureEntry[] = PROGRESSION_CAPTURES,
): CapturePlan {
  const plan: CapturePlan = { fill: new Map(), kept: [], problems: [] }
  for (const { n, says, bosses } of entries) {
    const step = steps[n - 1]
    const text = (step?.segments ?? []).map((segment) => segment.text ?? '').join(' ')
    if (!text.includes(says)) {
      plan.problems.push(`El paso ${n} no dice «${says}».`)
      continue
    }
    const missing = bosses.filter((id) => !monsters.has(id))
    if (missing.length) {
      plan.problems.push(`Paso ${n}: sin datos del juego de los monstruos ${missing.join(', ')}.`)
      continue
    }
    if (step.captures?.length) plan.kept.push(n)
    else
      plan.fill.set(
        n - 1,
        bosses.map((id) => monsters.get(id)!),
      )
  }
  return plan
}
