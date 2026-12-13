/**
 * Las cabeceras de seguridad, del sitio, del panel y de la API.
 *
 * - HSTS un año, solo para el dominio que responde: sin `includeSubDomains` ni `preload`, que
 *   obligarían HTTPS en subdominios que no controla esta app y son difíciles de deshacer.
 * - `X-Frame-Options: SAMEORIGIN`: la vista previa del panel enmarca la web desde el mismo
 *   dominio; nadie más puede enmarcarla.
 * - La Content-Security-Policy, que bloquea (SEC-2b), no está aquí: lleva UMAMI_HOST y SENTRY_DSN,
 *   que se leen al ejecutar y no al compilar, así que la pone src/proxy.ts en cada documento
 *   (src/lib/site/csp.ts). next.config evalúa headers() una vez, al compilar.
 *
 * Los chunks de /_next/static solo llevan `nosniff`: las demás actúan sobre documentos y
 * navegaciones, y cada script sumaba unos 200 bytes al presupuesto de JS (lighthouserc.cjs
 * cuenta bytes transferidos, cabeceras incluidas).
 */
export const STATIC_ASSET_HEADERS = [{ key: 'X-Content-Type-Options', value: 'nosniff' }]

export const DOCUMENT_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
]

export const SECURITY_HEADERS = [...STATIC_ASSET_HEADERS, ...DOCUMENT_HEADERS]

/** Las cabeceras de next.config: `nosniff` en todas las rutas, el resto fuera de /_next/static. */
export async function securityHeaders() {
  return [
    { source: '/:path*', headers: STATIC_ASSET_HEADERS },
    { source: '/:path((?!_next/static/).*)', headers: DOCUMENT_HEADERS },
  ]
}
