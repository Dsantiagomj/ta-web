import { resendTransport } from './email-resend'

// El envío de correos de miembros. Better Auth llama a `sendMemberEmail` (src/lib/members/auth.ts
// es el único que importa esto) y este módulo entrega el mensaje: al transporte fijado con
// `setMemberEmailTransport` (las pruebas) o, si hay `RESEND_API_KEY`, a Resend (AUTH-8), que pone
// las plantillas en español. Aquí viaja solo el destinatario, el tipo y el enlace.
type Env = Record<string, string | undefined>

export type MemberEmailKind = 'verification' | 'reset' | 'change-email'

export interface MemberEmail {
  to: string
  kind: MemberEmailKind
  /** El enlace de un solo uso que el miembro abre desde el correo. */
  url: string
}

export type MemberEmailTransport = (message: MemberEmail) => Promise<void>

let transport: MemberEmailTransport | undefined

/** El remitente si `MEMBER_EMAIL_FROM` no dice otro; el dominio está verificado en Resend. */
export const DEFAULT_MEMBER_EMAIL_FROM = 'Torrente Arcano <cuentas@torrentearcano.com>'

/** Fija el transporte de la app (o lo quita con `undefined`). */
export function setMemberEmailTransport(next: MemberEmailTransport | undefined): void {
  transport = next
}

/**
 * Entrega el mensaje. Sin transporte ni `RESEND_API_KEY`, en producción lanza (un miembro que espera un correo
 * que nunca llega es peor que un error); fuera de producción no hace nada. En ningún caso
 * escribe el correo ni el enlace en los registros: el enlace es una credencial.
 */
export async function sendMemberEmail(message: MemberEmail, env: Env = process.env): Promise<void> {
  if (transport) return transport(message)
  const apiKey = env.RESEND_API_KEY
  if (apiKey) {
    const from = env.MEMBER_EMAIL_FROM || DEFAULT_MEMBER_EMAIL_FROM
    return resendTransport({ apiKey, from })(message)
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('No hay transporte de correo para los miembros configurado (AUTH-8)')
  }
}
