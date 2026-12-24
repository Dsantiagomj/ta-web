import { NO_STORE } from '@/lib/http/reply'

// Un trozo de HTML de una checklist (un paso), pintado por el servidor para la isla. Va como
// text/html, como la página: la CDN lo guarda y se vacía con ella al publicar
// (src/lib/site/cdn-purge.ts). El navegador lo guarda cinco minutos.
export const CHECKLIST_FRAGMENT_CACHE_CONTROL =
  'public, max-age=300, s-maxage=86400, stale-while-revalidate=3600'

/**
 * `preview`: lo pidió la vista previa. No se guarda, tampoco sin sesión (que lee lo publicado):
 * con la misma dirección, quien vuelva a entrar al panel vería lo publicado y no el borrador.
 */
export function checklistFragmentResponse(html: string | null, preview: boolean): Response {
  return new Response(html ?? '', {
    status: html === null ? 404 : 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': html === null || preview ? NO_STORE : CHECKLIST_FRAGMENT_CACHE_CONTROL,
      'X-Robots-Tag': 'noindex',
    },
  })
}
