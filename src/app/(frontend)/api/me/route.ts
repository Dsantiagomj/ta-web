// /api/me (AUTH-10): quién mira, para el botón de cuenta de la cabecera. Las páginas se
// guardan una vez para todos (ISR), así que la cabecera lo pide con `fetch` al cargar y nunca
// lo pinta el servidor. Lleva datos del miembro: ninguna respuesta se guarda en una caché.
// De paso pone, renueva o quita el indicio de sesión (SA-12, session-hint.ts); un error no lo toca.
// Apagada sin MEMBERS_ENABLED=1, como /api/auth/*.
import { captureException } from '@sentry/nextjs'

import { getAccount } from '@/lib/members/account'
import { membersEnabled, membersMode } from '@/lib/members/flags'
import { hintFromMe } from '@/lib/members/session-hint'

export const dynamic = 'force-dynamic'

const NO_STORE = 'private, no-store'

export async function GET(request: Request): Promise<Response> {
  if (!membersEnabled(process.env)) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': NO_STORE } })
  }
  try {
    const account = await getAccount(request.headers)
    const response = Response.json(account, { headers: { 'Cache-Control': NO_STORE } })
    const hint = hintFromMe(
      request.headers.get('cookie'),
      account.signedIn,
      membersMode(process.env) === 'beta',
    )
    if (hint) response.headers.append('Set-Cookie', hint)
    return response
  } catch (error) {
    // Sin esto Next respondería su 500 sin Cache-Control; el error sigue llegando a Sentry.
    captureException(error)
    return new Response(null, { status: 500, headers: { 'Cache-Control': NO_STORE } })
  }
}
