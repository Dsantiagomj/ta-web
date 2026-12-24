import { memberAuthOptions } from '@/lib/members/auth'

/**
 * Si el Origin de la petición es el del sitio: el de `BETTER_AUTH_URL` (o `NEXT_PUBLIC_SITE_URL`),
 * el mismo que Better Auth da por de confianza; sin ninguno (desarrollo, pruebas), el de la
 * petición. Una escritura vale solo así: sin Origin o con otro, no (CSRF).
 */
export function originIsOurs(request: Request, env: Record<string, string | undefined>): boolean {
  const origin = request.headers.get('origin')
  return origin !== null && origin === new URL(memberAuthOptions(env).baseURL ?? request.url).origin
}
