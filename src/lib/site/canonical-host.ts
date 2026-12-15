/**
 * El host sin www del origen público, si el origen público va en www: torrentearcano.com para
 * https://www.torrentearcano.com. Null si el origen no lleva www (dev, pruebas).
 */
export function bareHost(publicOrigin: string): string | null {
  const host = new URL(publicOrigin).host.toLowerCase()
  return host.startsWith('www.') ? host.slice(4) : null
}

/**
 * El host al que se pidió, en minúsculas. Detrás del proxy de Railway el host público llega en
 * X-Forwarded-Host (el primero de la lista); si falta, en Host.
 */
export function requestHost(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-host')?.split(',')[0]
  return (forwarded ?? headers.get('host') ?? '').trim().toLowerCase()
}

/**
 * La URL en www a la que va una petición que llegó al dominio sin www, o null si no hace falta.
 * Detrás del proxy de Railway el host público llega en X-Forwarded-Host; si falta, en Host.
 */
export function canonicalHostRedirect(
  headers: Headers,
  pathAndQuery: string,
  publicOrigin: string,
): string | null {
  const bare = bareHost(publicOrigin)
  if (!bare) return null
  if (requestHost(headers) !== bare) return null
  // Se pega al origen, nunca se resuelve contra él: «//otro.com» o «/\otro.com» no cambian de
  // host. Las barras del principio se juntan en una.
  const path = `/${pathAndQuery.replace(/^[/\\]+/, '')}`
  return `${new URL(publicOrigin).origin}${path}`
}
