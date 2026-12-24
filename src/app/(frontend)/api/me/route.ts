// /api/me (AUTH-10): quién mira, para el botón de cuenta de la cabecera. Las páginas se
// guardan una vez para todos (ISR), así que la cabecera lo pide con `fetch` al cargar y nunca
// lo pinta el servidor. Lleva datos del miembro: ninguna respuesta se guarda en una caché.
// De paso pone, renueva o quita el indicio de sesión (SA-12, session-hint.ts); un error no lo toca.
// Apagada sin MEMBERS_ENABLED=1, como /api/auth/*.
import { captureException } from '@sentry/nextjs'

import { reply } from '@/lib/http/reply'
import { getAccount } from '@/lib/members/account'
import { membersEnabled, membersMode } from '@/lib/members/flags'
import { hintFromMe, sessionEnded } from '@/lib/members/session-hint'

export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<Response> {
  if (!membersEnabled(process.env)) {
    return reply(404)
  }
  try {
    const account = await getAccount(request.headers)
    const cookie = request.headers.get('cookie')
    const beta = membersMode(process.env) === 'beta'
    const body =
      !account.signedIn && sessionEnded(cookie, beta) ? { ...account, ended: true } : account
    const response = reply(200, body)
    const hint = hintFromMe(cookie, account.signedIn, beta)
    if (hint) response.headers.append('Set-Cookie', hint)
    return response
  } catch (error) {
    // Sin esto Next respondería su 500 sin Cache-Control; el error sigue llegando a Sentry.
    captureException(error)
    return reply(500)
  }
}
