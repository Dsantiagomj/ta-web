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

/** Cuánto se espera a saber quién mira; el mismo tope que los anuncios (src/lib/ads/ads.ts). */
export const WAIT_MS = 3000

/** Lo que tarde menos de WAIT_MS; si no, `null`. */
async function inTime<T>(answer: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), WAIT_MS)
  })
  try {
    return await Promise.race([answer, late])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Pide una página del hilo y dice como quién se leyó. Si la sesión de un miembro ya no vale (401),
 * se lee el público. Si no se sabe quién mira (`null`), se prueba con el del miembro. Si en la
 * primera página lo del miembro falla o tarda, se lee el público con `unsure`: los comentarios los
 * puede leer cualquiera, pero no se sabe quién mira y la isla no debe invitar a entrar.
 */
export async function requestThread<R extends { status: number }>(
  guideId: number,
  member: boolean | null,
  get: (url: string, cache?: RequestCache) => Promise<R>,
  before?: string,
): Promise<{ member: boolean | null; response: R; unsure: boolean }> {
  let known = member
  let unsure = false
  if (member !== false) {
    const asked = get(threadUrl(guideId, true, before))
    const own = member ? await asked : await inTime(asked)
    if (own?.status === 401) known = false
    else if (own && (own.status === 200 || before))
      return { member: member ?? true, response: own, unsure }
    else unsure = true
  }
  // El público se guarda un minuto: lo decide su `Cache-Control`, y con `no-store` se lo saltaría.
  const response = await get(threadUrl(guideId, false, before), 'default')
  return { member: known, response, unsure }
}

/**
 * Si quien mira ha entrado, con la sesión de la página (`getMe`: aquí no se pregunta otra vez).
 * Sin nada que indique una sesión no se preguntó y se lee el público. `null` si se preguntó y
 * falló o tarda: no se sabe (requestThread).
 */
export async function isMember(ask: () => Promise<Me | null> = getMe): Promise<boolean | null> {
  const me = await inTime(ask())
  return me?.signedIn ?? (MAY_HAVE_SESSION.test(document.cookie) ? null : false)
}
