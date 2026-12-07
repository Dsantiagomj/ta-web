/**
 * Las cabeceras de seguridad de todas las respuestas, del sitio y del panel.
 *
 * - HSTS un año, solo para el dominio que responde: sin `includeSubDomains` ni `preload`, que
 *   obligarían HTTPS en subdominios que no controla esta app y son difíciles de deshacer.
 * - `X-Frame-Options: SAMEORIGIN`: la vista previa del panel enmarca la web desde el mismo
 *   dominio; nadie más puede enmarcarla.
 * - Sin Content-Security-Policy todavía: necesita probarse antes en modo Report-Only.
 */
export const SECURITY_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
]

/** Las cabeceras de next.config para todas las rutas. */
export async function securityHeaders() {
  return [{ source: '/:path*', headers: SECURITY_HEADERS }]
}
