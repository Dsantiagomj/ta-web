import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

import { countResendSend } from './email-quota'
import { resendTransport } from './email-resend'

// El envío de correos de miembros. Better Auth llama a `sendMemberEmail` (src/lib/members/auth.ts
// es el único que importa esto) y este módulo entrega el mensaje: al transporte fijado con
// `setMemberEmailTransport` (las pruebas), a la carpeta `MEMBER_EMAIL_OUTBOX` (las pruebas E2E) o,
// si hay `RESEND_API_KEY`, a Resend (AUTH-8), que pone las plantillas en español. Aquí viaja solo el destinatario, el tipo y el enlace.
type Env = Record<string, string | undefined>

/**
 * `change-email-confirm` va al correo ACTUAL de una cuenta con el correo verificado que pidió
 * cambiarlo; `change-email` al correo nuevo, cuando el de ahora ya lo confirmó.
 */
export type MemberEmailKind = 'verification' | 'reset' | 'change-email' | 'change-email-confirm'

export interface MemberEmail {
  to: string
  kind: MemberEmailKind
  /** El enlace de un solo uso que el miembro abre desde el correo. */
  url: string
  /** Solo en `change-email-confirm`: la dirección a la que se quiere mudar la cuenta. */
  newEmail?: string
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
 * El buzón de las pruebas E2E: el servidor de Playwright es otro proceso y corre un build de
 * producción, así que no puede fijar un transporte. Con `MEMBER_EMAIL_OUTBOX=<carpeta>` cada
 * mensaje se escribe como un JSON (`{ to, kind, url }`; el enlace es una credencial de un solo
 * uso). Nunca debe quedar encendido en un despliegue real: con `NODE_ENV=production` lanza,
 * salvo que `E2E_OUTBOX_ALLOWED=1` (que solo pone `playwright.config.ts`) lo permita.
 */
async function writeToOutbox(message: MemberEmail, dir: string, env: Env): Promise<void> {
  if (env.NODE_ENV === 'production' && env.E2E_OUTBOX_ALLOWED !== '1') {
    throw new Error('MEMBER_EMAIL_OUTBOX solo se permite en las pruebas E2E (E2E_OUTBOX_ALLOWED=1)')
  }
  await mkdir(dir, { recursive: true })
  // El prefijo (nanosegundos, con ceros a la izquierda) ordena los archivos como se enviaron.
  const order = process.hrtime.bigint().toString().padStart(20, '0')
  await writeFile(join(dir, `${order}-${randomUUID()}.json`), JSON.stringify(message))
}

/**
 * Entrega el mensaje. Sin transporte ni `RESEND_API_KEY`, en producción lanza (un miembro que espera un correo
 * que nunca llega es peor que un error); fuera de producción no hace nada. En ningún caso
 * escribe el correo ni el enlace en los registros: el enlace es una credencial.
 */
export async function sendMemberEmail(message: MemberEmail, env: Env = process.env): Promise<void> {
  if (transport) return transport(message)
  if (env.MEMBER_EMAIL_OUTBOX) return writeToOutbox(message, env.MEMBER_EMAIL_OUTBOX, env)
  const apiKey = env.RESEND_API_KEY
  if (apiKey) {
    const from = env.MEMBER_EMAIL_FROM || DEFAULT_MEMBER_EMAIL_FROM
    await resendTransport({ apiKey, from })(message)
    // OPS-4: la cuota de Resend; solo los envíos reales cuentan y contar nunca falla el envío.
    await countResendSend()
    return
  }
  if (env.NODE_ENV === 'production') {
    throw new Error('No hay transporte de correo para los miembros configurado (AUTH-8)')
  }
}
