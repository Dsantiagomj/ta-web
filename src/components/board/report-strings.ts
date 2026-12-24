// Los textos del diálogo de reportar: aparte de strings.ts porque se bajan con él, al usarlo.
import type { BoardPerson } from './types'

export const reportStrings = {
  post: 'Reportar anuncio',
  message: 'Reportar mensaje',
  quote: (name: string, text: string) => `De ${name}: «${text}»`,
  reason: 'Motivo',
  reasons: {
    spam: 'Spam o publicidad',
    offensive: 'Insulta o acosa a alguien',
    other: 'Otra cosa',
  },
  hint: {
    post: 'Torre lo verá en el panel. Quien lo escribió no sabe quién lo reportó.',
    // En una conversación de dos no se promete que no se sepa quién reportó.
    message:
      'Torre lo verá en el panel. No le avisamos a quien lo escribió, pero si solo están ustedes dos, podría deducirlo.',
  },
  cancel: 'Cancelar',
  send: 'Reportar',
  sending: 'Enviando…',
} as const

const QUOTE_CHARS = 70

/** Lo que cita el diálogo de reportar: el nombre y el comienzo del texto. */
export function quoteText({ name }: BoardPerson, body: string): string {
  const chars = [...body]
  return reportStrings.quote(
    name,
    chars.length > QUOTE_CHARS ? `${chars.slice(0, QUOTE_CHARS).join('')}…` : body,
  )
}
