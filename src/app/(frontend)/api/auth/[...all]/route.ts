// Better Auth en /api/auth/*. La carpeta estática `auth` gana al catch-all de Payload
// ((payload)/api/[...slug]), así que la API REST de Payload no cambia. Apagada sin
// MEMBERS_ENABLED=1, y ninguna respuesta se guarda en una caché: llevan cookies de sesión.
import { captureException, captureMessage } from '@sentry/nextjs'

import { getMemberAuth } from '@/lib/members/auth'
import { withBoundedBody } from '@/lib/members/auth-body'
import { edgeSecretFrom, withTrustedClientIp } from '@/lib/members/client-ip'
import { membersEnabled } from '@/lib/members/flags'
import { hintFromAuth } from '@/lib/members/session-hint'

export const dynamic = 'force-dynamic'

const NO_STORE = 'private, no-store'

// Si la regla de Cloudflare que añade x-ta-edge falta o lleva otro valor, todas las visitas
// pasan a compartir unas pocas IP de Cloudflare y sus límites de uso. Un aviso por proceso:
// basta para verlo y no llena Sentry. Sin la IP: el aviso es de configuración.
let edgeWarned = false
function warnUnprovenEdge(): void {
  if (edgeWarned) return
  edgeWarned = true
  captureMessage(
    'cf-connecting-ip llegó sin x-ta-edge válido: falta la regla de Cloudflare o alguien entra por el origen de Railway',
    'warning',
  )
}

async function handle(request: Request): Promise<Response> {
  if (!membersEnabled(process.env)) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': NO_STORE } })
  }
  let response: Response
  try {
    // Antes que nada: los límites por correo leen el cuerpo antes que los de Better Auth.
    const bounded = await withBoundedBody(request)
    if (!bounded) {
      return new Response(null, { status: 413, headers: { 'Cache-Control': NO_STORE } })
    }
    // Antes que Better Auth: sin EDGE_SECRET en producción no hay IP fiable para los límites.
    const trusted = withTrustedClientIp(bounded, edgeSecretFrom(process.env), warnUnprovenEdge)
    const auth = await getMemberAuth()
    response = await auth.handler(trusted)
  } catch (error) {
    // Sin esto Next respondería su 500 sin Cache-Control; el error sigue llegando a Sentry.
    captureException(error)
    return new Response(null, { status: 500, headers: { 'Cache-Control': NO_STORE } })
  }
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', NO_STORE)
  const hint = hintFromAuth(headers.getSetCookie())
  if (hint) headers.append('Set-Cookie', hint)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export { handle as GET, handle as POST }
