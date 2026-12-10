// El envío de correos de miembros. Better Auth llama a `sendMemberEmail` y este módulo solo
// entrega el mensaje al transporte que alguien haya configurado: Resend lo hará en AUTH-8
// (src/lib/members/auth.ts es el único que importa esto). El texto y las plantillas también
// son de AUTH-8; aquí viaja solo el destinatario, el tipo y el enlace.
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

/** Fija el transporte de la app (o lo quita con `undefined`). */
export function setMemberEmailTransport(next: MemberEmailTransport | undefined): void {
  transport = next
}

/**
 * Entrega el mensaje. Sin transporte, en producción lanza (un miembro que espera un correo
 * que nunca llega es peor que un error); fuera de producción no hace nada. En ningún caso
 * escribe el correo ni el enlace en los registros: el enlace es una credencial.
 */
export async function sendMemberEmail(message: MemberEmail, env: Env = process.env): Promise<void> {
  if (transport) return transport(message)
  if (env.NODE_ENV === 'production') {
    throw new Error('No hay transporte de correo para los miembros configurado (AUTH-8)')
  }
}
