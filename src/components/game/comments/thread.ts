// Qué hilo pide la isla de comentarios (SA-13), sin React: se prueba solo
// (tests/unit/comments-thread.test.ts). Quien no ha entrado lee /api/comentarios, igual para
// todos y guardado un minuto en la CDN; un miembro, /api/comentarios/miembro, que no se guarda:
// ahí ve al momento lo que acaba de publicar, sus reportes y si puede escribir.

export function threadUrl(guideId: number, member: boolean, before?: string): string {
  const cursor = before ? `&before=${encodeURIComponent(before)}` : ''
  return `/api/comentarios${member ? '/miembro' : ''}?guide=${guideId}${cursor}`
}

/**
 * Pide una página del hilo y dice como quién se leyó: si la sesión de un miembro ya no vale
 * (401), se lee el público.
 */
export async function requestThread<R extends { status: number }>(
  guideId: number,
  member: boolean,
  get: (url: string) => Promise<R>,
  before?: string,
): Promise<{ member: boolean; response: R }> {
  const response = await get(threadUrl(guideId, member, before))
  if (!member || response.status !== 401) return { member, response }
  return { member: false, response: await get(threadUrl(guideId, false, before)) }
}

/** Si quien mira ha entrado. Con un error o sin red no se sabe: lee el hilo público. */
export async function isMember(fetcher: typeof fetch = fetch): Promise<boolean> {
  try {
    const response = await fetcher('/api/me', { cache: 'no-store', credentials: 'same-origin' })
    if (!response.ok) return false
    return ((await response.json()) as { signedIn?: unknown } | null)?.signedIn === true
  } catch {
    return false
  }
}
