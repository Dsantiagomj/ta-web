// El cambio de ruta del 2026-12-22 sobre una checklist de progresión ya guardada: el Kwoknan, donde
// se aprende Captura de Almas, va antes que las mazmorras del Ocre, y la entrega del Ocre manda
// capturar lo que falte. Una checklist nueva ya sale así de docs/research. Las guardadas tienen
// retoques en otros pasos (lo que necesitan), y con uno solo import:checklist-progresion respeta
// la lista entera; por eso aquí se mueven los pasos guardados, cada uno con todo lo suyo, y solo
// cambian los textos de abajo. Código puro: lo prueba tests/unit.

export interface RouteChange {
  /** El primer paso del tramo que se reordena. */
  first: number
  /** Las claves (`legacyNumber`) de los pasos del tramo, en el orden de antes y en el nuevo. */
  before: number[]
  after: number[]
  texts: { key: number; from: string; to: string }[]
  zones: { key: number; from: string; to: string }[]
}

export const PROGRESSION_ROUTE: RouteChange = {
  first: 26,
  before: [29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43],
  after: [30, 31, 32, 33, 34, 35, 36, 37, 43, 29, 38, 39, 40, 41, 42],
  texts: [
    {
      key: 30,
      from: 'Captura su alma si ya tienes Captura de Almas; si no, vuelve más tarde: la pide «Verde esmeralda».',
      to: 'Su alma la pide «Verde esmeralda»: vuelve a por ella cuando tengas Captura de Almas (paso 034).',
    },
    { key: 37, from: 'Cierra el 033.', to: 'Cierra el 032.' },
    {
      key: 43,
      from: 'Sin este hechizo no hay Dofus Esmeralda.',
      to: 'Sin este hechizo no hay Dofus Esmeralda ni Dofus Ocre. Ya con él, vuelve a por las almas de los jefes que pasaste antes: Girasol Hambriento, Jalató Real, Mob Lasponja y Boostacho.',
    },
    {
      key: 236,
      from: '«El fin de la eternidad» si ya la completaste.',
      to: '«El fin de la eternidad». Antes captura las almas que te falten: los jefes de mazmorra y los archimonstruos. La checklist del «Dofus Ocre» te dice cuáles son.',
    },
  ],
  zones: [{ key: 29, from: 'Niv. 50 · Vuelta al mundo', to: 'Niv. 55 · Vuelta al mundo' }],
}

export interface RouteStep {
  legacyNumber?: number | null
  zone?: string | null
  segments?: { text?: string | null }[] | null
}

export interface RoutePlan<T> {
  steps: T[]
  /** Los pasos que cambian de sitio, de texto o de zona, por su número nuevo. */
  changed: number[]
  /** Por qué no se puede escribir nada. */
  problems: string[]
}

export function planRoute<T extends RouteStep>(
  stored: T[],
  { first, before, after, texts, zones }: RouteChange = PROGRESSION_ROUTE,
): RoutePlan<T> {
  const steps = [...stored]
  const problems: string[] = []
  const at = first - 1
  const block = stored.slice(at, at + before.length)
  const inOrder = (keys: number[]) =>
    block.length === keys.length && keys.every((key, index) => block[index].legacyNumber === key)
  if (inOrder(before)) {
    const byKey = new Map(block.map((step) => [step.legacyNumber, step]))
    steps.splice(at, block.length, ...after.map((key) => byKey.get(key)!))
  } else if (!inOrder(after)) {
    problems.push(
      `Los pasos ${first} a ${at + before.length} no están en el orden de antes ni en el nuevo.`,
    )
  }
  const indexOf = (key: number) => steps.findIndex((step) => step.legacyNumber === key)

  for (const { key, from, to } of texts) {
    const index = indexOf(key)
    const segments = steps[index]?.segments ?? []
    if (segments.some((segment) => segment.text?.includes(to))) continue
    const segment = segments.findIndex(({ text }) => text?.includes(from))
    if (segment < 0) {
      // Con su número de ahora, que es el que se ve en el panel.
      const n = stored.findIndex((step) => step.legacyNumber === key) + 1
      problems.push(`El paso ${n || `con clave ${key}`} no dice «${from}».`)
      continue
    }
    steps[index] = {
      ...steps[index],
      segments: segments.map((each, n) =>
        n === segment ? { ...each, text: each.text!.replace(from, () => to) } : each,
      ),
    }
  }
  // Una zona que Torre cambió no se toca: no dice nada que la ruta necesite.
  for (const { key, from, to } of zones) {
    const index = indexOf(key)
    if (steps[index]?.zone === from) steps[index] = { ...steps[index], zone: to }
  }
  return {
    steps,
    changed: steps.flatMap((step, index) => (step === stored[index] ? [] : [index + 1])),
    problems,
  }
}
