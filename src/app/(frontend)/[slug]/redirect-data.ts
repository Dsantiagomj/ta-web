import { notFound, permanentRedirect } from 'next/navigation'

import { readCachedRedirects } from '@/lib/redirects/published'
import { redirectTarget } from '@/lib/redirects/slug-redirects'

/**
 * Lo que responde /<slug> cuando no hay nada publicado con ese slug: un 308 a su dirección
 * nueva si Torre la cambió (siguiendo la cadena hasta el final), o 404. Se mira al final,
 * así que una página que publica una dirección vieja siempre gana a su fila.
 */
export async function redirectOrNotFound(slug: string): Promise<never> {
  const target = redirectTarget(new Map(await readCachedRedirects()), slug)
  if (target) permanentRedirect(`/${target}`)
  notFound()
}
