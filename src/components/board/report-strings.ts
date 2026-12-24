// Los textos del diálogo de reportar: aparte de strings.ts porque se bajan con él, al usarlo.
export const reportStrings = {
  post: 'Reportar anuncio',
  message: 'Reportar mensaje',
  quote: (name: string, text: string) => `De ${name}: «${text}»`,
  hint: {
    post: 'Torre lo verá en el panel. Quien lo escribió no sabe quién lo reportó.',
    // En una conversación de dos no se promete que no se sepa quién reportó.
    message:
      'Torre lo verá en el panel. No le avisamos a quien lo escribió, pero si solo están ustedes dos, podría deducirlo.',
  },
} as const

/** Los motivos de siempre; los intercambios añaden el suyo. */
export const reportReasons = {
  spam: 'Spam o publicidad',
  offensive: 'Insulta o acosa a alguien',
  other: 'Otra cosa',
} as const

const errors = {
  signedOut: 'Tu sesión se cerró. Entra otra vez y prueba.',
  own: 'No puedes reportar lo que escribiste tú.',
  limit: 'Has reportado mucho en la última hora. Prueba más tarde.',
  gone: 'Eso ya no está.',
  failed: 'No se pudo enviar. Prueba otra vez.',
} as const
const BY_STATUS: Partial<Record<number, string>> = {
  401: errors.signedOut,
  404: errors.gone,
  429: errors.limit,
}

/** Por qué no se pudo reportar. */
export const reportError = (status: number, code?: string): string =>
  BY_STATUS[status] ?? (code === 'own' ? errors.own : errors.failed)

const QUOTE_CHARS = 70

/** Lo que cita el diálogo de reportar: el nombre y el comienzo del texto. */
export function quoteText({ name }: { name: string }, body: string): string {
  const chars = [...body]
  return reportStrings.quote(
    name,
    chars.length > QUOTE_CHARS ? `${chars.slice(0, QUOTE_CHARS).join('')}…` : body,
  )
}
