// El nombre de un paso, el mismo en la checklist, en el tablero y en «Así se verá» del panel. Sin
// dependencias pesadas: lo carga el panel.

interface NamedStep {
  title?: string | null
  segments?: { text?: string | null }[] | null
}

// El logro citado, entre comillas rectas (las checklists portadas) o latinas (la de progresión).
const ACHIEVEMENT_QUOTE = /Logro (?:"([^"]+)"|«([^»]+)»)/

/** El texto de un paso: sus tramos seguidos. */
export const stepText = (step: NamedStep) =>
  (step.segments ?? []).map((segment) => segment.text ?? '').join(' ')

/** El título que escribió Torre o, vacío, el logro que cita el texto o su primera frase. */
export function stepName(step: NamedStep): string {
  const title = step.title?.trim()
  if (title) return title
  const text = stepText(step)
  const match = ACHIEVEMENT_QUOTE.exec(text)
  const quoted = match?.[1] ?? match?.[2]
  if (quoted) return quoted
  return text.split('. ')[0].replace(/\.$/, '').trim()
}
