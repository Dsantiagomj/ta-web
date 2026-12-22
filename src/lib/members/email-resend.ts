import type { MemberEmailTransport } from './email'
import { renderCodeEmail, renderMemberEmail } from './email-templates'

// El transporte de Resend para los correos de miembros (AUTH-8): un POST a su API con `fetch`,
// sin SDK ni dependencias nuevas. Los errores dicen solo el estado: ni el correo del miembro,
// ni el enlace o el código (son credenciales), ni la clave salen de aquí.

const RESEND_EMAILS_URL = 'https://api.resend.com/emails'
const TIMEOUT_MS = 10_000

export interface ResendOptions {
  apiKey: string
  from: string
  fetch?: (input: string, init: RequestInit) => Promise<Response>
}

export function resendTransport({
  apiKey,
  from,
  fetch = globalThis.fetch,
}: ResendOptions): MemberEmailTransport {
  return async (message) => {
    const { to, kind } = message
    const email =
      'code' in message
        ? renderCodeEmail(message.kind, message.code)
        : renderMemberEmail(message.kind, message.url, { newEmail: message.newEmail })
    let response: Response
    try {
      response = await fetch(RESEND_EMAILS_URL, {
        method: 'POST',
        headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from,
          to: [to],
          subject: email.subject,
          text: email.text,
          html: email.html,
          // El webhook de rebotes (OPS-4) lee de aquí qué correo era, sin guardar nada del miembro.
          tags: [{ name: 'kind', value: kind }],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch (error) {
      const name = error instanceof Error ? error.name : 'Error'
      throw new Error(`Resend no respondió al enviar un correo de miembro (${kind}, ${name})`)
    }
    if (!response.ok) {
      throw new Error(
        `Resend respondió ${response.status} al enviar un correo de miembro (${kind})`,
      )
    }
  }
}
