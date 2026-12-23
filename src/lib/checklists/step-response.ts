// Un trozo de HTML de una checklist (un paso), pintado por el servidor para la isla. Va como
// text/html, como la página: la CDN lo guarda y se vacía con ella al publicar
// (src/lib/site/cdn-purge.ts). El navegador lo guarda cinco minutos.
export const CHECKLIST_FRAGMENT_CACHE_CONTROL =
  'public, max-age=300, s-maxage=86400, stale-while-revalidate=3600'

const NO_STORE = 'private, no-store'

/** `privateRead`: lo leyó un usuario del panel (un borrador), así que no se guarda. */
export function checklistFragmentResponse(html: string | null, privateRead: boolean): Response {
  return new Response(html ?? '', {
    status: html === null ? 404 : 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': html === null || privateRead ? NO_STORE : CHECKLIST_FRAGMENT_CACHE_CONTROL,
      'X-Robots-Tag': 'noindex',
    },
  })
}
