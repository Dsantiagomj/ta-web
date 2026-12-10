// Better Auth en /api/auth/*. La carpeta estática `auth` gana al catch-all de Payload
// ((payload)/api/[...slug]), así que la API REST de Payload no cambia. Apagada sin
// MEMBERS_ENABLED=1, y ninguna respuesta se guarda en una caché: llevan cookies de sesión.
import { getMemberAuth } from '@/lib/members/auth'
import { membersEnabled } from '@/lib/members/flags'

export const dynamic = 'force-dynamic'

const NO_STORE = 'private, no-store'

async function handle(request: Request): Promise<Response> {
  if (!membersEnabled(process.env)) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': NO_STORE } })
  }
  const auth = await getMemberAuth()
  const response = await auth.handler(request)
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', NO_STORE)
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export { handle as GET, handle as POST }
