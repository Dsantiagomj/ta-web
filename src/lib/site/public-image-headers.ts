/**
 * Las imágenes fijas del sitio (public/img: los huevos del modo, el arte del juego, la
 * portada). Next las sirve con `max-age=0`, así que la CDN de Railway no las guarda y cada
 * visita las revalida contra la web. Un día en el navegador y en la CDN, y una semana más
 * servidas viejas mientras se refrescan, como las de Media (src/collections/Media.ts).
 * No es immutable: sus nombres no llevan hash. Por eso un dibujo nuevo lleva un nombre nuevo: con el
 * de antes, quien ya lo tenía sigue viendo el viejo un día o más.
 */
export const PUBLIC_IMAGE_CACHE_CONTROL = 'public, max-age=86400, stale-while-revalidate=604800'

/** Las cabeceras de next.config para public/img. */
export async function publicImageHeaders() {
  return [
    {
      source: '/img/:path*',
      headers: [{ key: 'Cache-Control', value: PUBLIC_IMAGE_CACHE_CONTROL }],
    },
  ]
}
