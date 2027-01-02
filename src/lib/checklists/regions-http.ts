// GET /api/regiones/<slug>: la vista por región de una checklist de almas (el Ocre), solo para un
// miembro con Premium vigente (DESIGN.md, Souls checklist). La página pública no la trae en su
// HTML: la isla la pide al elegir «Por región». Cuentas apagadas, 404; sin sesión, 401; sin
// Premium, 403 y sin HTML; demasiadas peticiones, 429. Nada se guarda en una caché: la respuesta es de quien la pide.
import { NO_STORE, reply } from '@/lib/http/reply'
import { SHARED_READS } from '@/lib/members/rate-limit'
import { memberRoute, type RouteDeps } from '@/lib/members/route'

export type RegionsHttpDeps = RouteDeps & {
  /** La vista por región de la checklist publicada `slug`, ya pintada; null si no es de almas. */
  render: (slug: string) => Promise<string | null>
}

export function handleRegionsGet(
  request: Request,
  slug: string,
  deps: RegionsHttpDeps,
): Promise<Response> {
  return memberRoute(request, deps, { limit: SHARED_READS, premium: true }, async () => {
    const html = await deps.render(slug)
    if (html === null) return reply(404, { error: 'not_found' })
    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': NO_STORE,
        'X-Robots-Tag': 'noindex',
      },
    })
  })
}
