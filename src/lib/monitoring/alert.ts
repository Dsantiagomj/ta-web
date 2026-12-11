import { captureMessage } from '@sentry/nextjs'

// Un aviso a Sentry que no es un error de código: un rebote de correo, la cuota de Resend que se
// llena (OPS-4). Nunca lleva direcciones de correo ni enlaces: solo etiquetas con dominios, tipos y
// cifras. Sin SDK iniciado (local, CI) no hace nada.
export interface OperationalAlert {
  message: string
  level: 'warning' | 'error'
  /** Etiquetas cortas y sin datos personales: se pueden buscar en Sentry. */
  tags: Record<string, string>
  /** Agrupa los avisos iguales en un solo problema. */
  fingerprint: string[]
  extra?: Record<string, string | number>
}

export function alertSentry({ message, level, tags, fingerprint, extra }: OperationalAlert): void {
  captureMessage(message, { level, tags, fingerprint, ...(extra ? { extra } : {}) })
}
