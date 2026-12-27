// Lo que enseña «Así se verá» de un paso, leído del estado del formulario de Payload (un campo
// por ruta, «steps.2.segments.0.text»). Sin React: lo usa StepPreview.tsx. Solo lee lo que ya
// está en el formulario; no pide nada a la red.
import { perFormState } from '@/lib/admin/per-form-state'
import { relationId } from '@/lib/admin/row-labels'
import { stepName } from '@/lib/checklists/step-name'
import { checklistStrings } from '@/lib/checklists/strings'

type FormFields = Record<string, { value?: unknown } | undefined>

export type PreviewPiece = {
  kind: string
  text: string
  /** La misión que deja a medias (un tramo «Dejar una misión a medias»). */
  quest: number | null
  /** El número del paso que la termina, si algún paso lo dice. */
  closesAt: number | null
}

export type StepPreviewModel = {
  number: number
  /** El título como saldrá en la web: el de Torre o el que sale del texto. Null sin ninguno. */
  title: string | null
  zone: string | null
  pieces: PreviewPiece[]
  quests: { quest: number | null; kind: string }[]
}

/** Lo que hace un tipo de tramo y cómo se llamaba; nada si el tipo no se conoce. */
export function segmentKindHelp(kind: unknown) {
  const guide = checklistStrings.segmentKindGuide as Record<string, { help: string; was?: string }>
  return typeof kind === 'string' && kind in guide ? guide[kind] : null
}

const FIELD =
  /^steps\.(\d+)\.(?:(stepId|title|zone|closes)|segments\.(\d+)\.(kind|text|quest|closes)|quests\.(\d+)\.(quest|kind))$/

const str = (value: unknown) => (typeof value === 'string' && value.trim() ? value : null)
const ids = (value: unknown) =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []

type Raw = {
  stepId: string | null
  title: string | null
  zone: string | null
  closes: string[]
  segments: Map<number, Record<string, unknown>>
  quests: Map<number, Record<string, unknown>>
}

/**
 * Los pasos del formulario en una pasada: lo que se pinta de uno y lo que lo cierra en otro. Una
 * vez por estado del formulario para todas las vistas previas; lo devuelto no se toca.
 */
const readSteps = perFormState((fields: FormFields): Raw[] => {
  const count = Number(fields.steps?.value ?? 0)
  if (!Number.isInteger(count) || count <= 0) return []
  const steps: Raw[] = Array.from({ length: count }, () => ({
    stepId: null,
    title: null,
    zone: null,
    closes: [],
    segments: new Map(),
    quests: new Map(),
  }))
  for (const [path, field] of Object.entries(fields)) {
    const match = FIELD.exec(path)
    const step = match ? steps[Number(match[1])] : undefined
    if (!match || !step) continue
    const value = field?.value
    if (match[2] === 'stepId') step.stepId = str(value)
    else if (match[2] === 'title') step.title = str(value)
    else if (match[2] === 'zone') step.zone = str(value)
    else if (match[2] === 'closes') step.closes = ids(value)
    else if (match[3] !== undefined) {
      const at = Number(match[3])
      step.segments.set(at, { ...step.segments.get(at), [match[4]!]: value })
    } else {
      const at = Number(match[5])
      step.quests.set(at, { ...step.quests.get(at), [match[6]!]: value })
    }
  }
  return steps
})

const inOrder = <T>(map: Map<number, T>) =>
  [...map.entries()].sort(([a], [b]) => a - b).map(([, value]) => value)

/** El primer paso, de los demás, que termina las misiones de este: por «También termina» o por un tramo. */
function closingStep(steps: Raw[], index: number): number | null {
  const own = steps[index]?.stepId
  if (!own) return null
  const at = steps.findIndex(
    (step, other) =>
      other !== index &&
      (step.closes.includes(own) ||
        inOrder(step.segments).some(
          (segment) => segment.kind === 'resolve' && ids(segment.closes).includes(own),
        )),
  )
  return at === -1 ? null : at + 1
}

/** El paso `index` como se verá; null si no hay tal paso. */
export function stepPreview(fields: FormFields, index: number): StepPreviewModel | null {
  const steps = readSteps(fields)
  const step = steps[index]
  if (!step) return null
  const closesAt = closingStep(steps, index)
  const segments = inOrder(step.segments).map(({ text }) => ({
    text: typeof text === 'string' ? text : '',
  }))
  return {
    number: index + 1,
    title: stepName({ title: step.title, segments }) || null,
    zone: step.zone,
    pieces: inOrder(step.segments)
      .filter((segment) => segment.kind !== undefined || str(segment.text))
      .map((segment) => {
        const kind = typeof segment.kind === 'string' ? segment.kind : 'plain'
        return {
          kind,
          text: typeof segment.text === 'string' ? segment.text : '',
          quest: kind === 'stop' ? relationId(segment.quest) : null,
          closesAt: kind === 'stop' ? closesAt : null,
        }
      }),
    quests: inOrder(step.quests).map((quest) => ({
      quest: relationId(quest.quest),
      kind: typeof quest.kind === 'string' ? quest.kind : 'mandatory',
    })),
  }
}

/** Lo que se pinta, como texto: el componente solo se vuelve a pintar si cambia algo de ahí. */
export const stepPreviewSignature = (fields: FormFields, index: number) =>
  JSON.stringify(stepPreview(fields, index))
