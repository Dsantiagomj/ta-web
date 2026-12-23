// Qué hilo pide la isla de comentarios (SA-13), sin React: se prueba solo
// (tests/unit/comments-thread.test.ts). Quien no ha entrado lee /api/comentarios, igual para
// todos y guardado un minuto en la CDN; un miembro, /api/comentarios/miembro, que no se guarda:
// ahí ve al momento lo que acaba de publicar, sus reportes y si puede escribir.
import { type Me, getMe } from '@/lib/site/me'
import { MAY_HAVE_SESSION } from '@/lib/site/session-hint'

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

/**
 * Si quien mira puede haber entrado, con la sesión de la página (`getMe`: aquí no se pregunta otra
 * vez). Sin nada que indique una sesión no se preguntó y se lee el público. Si se preguntó y falló,
 * no se sabe y se prueba con el del miembro, que da 401 a quien no ha entrado (requestThread).
 */
export async function mayBeMember(ask: () => Promise<Me | null> = getMe): Promise<boolean> {
  return (await ask())?.signedIn ?? MAY_HAVE_SESSION.test(document.cookie)
}
