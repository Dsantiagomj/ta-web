// Las dos peticiones a /api/progress (PROG-5), con lo que cada respuesta quiere decir para quien
// sincroniza. Nada de esto se importa desde `src/lib/members`: solo conoce la forma de la
// respuesta (AGENTS.md, Members and progress).
import { isEntry, type SyncEntry } from './entries'

export const PROGRESS_URL = '/api/progress'

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>

/** Lo que dice el servidor de un envío. */
export type PushResult =
  /** Lo guardó (o ya lo tenía): `now` es su reloj. */
  | { status: 'ok'; now: number }
  /** La sesión ya no vale: se deja de sincronizar y la cola se queda. */
  | { status: 'unauthorized' }
  /** Demasiadas peticiones: no se vuelve a llamar hasta `retryAfterMs`. */
  | { status: 'rate-limited'; retryAfterMs: number }
  /** No hay red o el servidor falló: se reintenta más tarde. */
  | { status: 'retry' }
  /** El servidor señaló qué entradas no valen (400 `invalid_entries`): se sueltan solo esas. */
  | { status: 'rejected'; indexes: number[] }
  /** El envío pesa demasiado (413): se parte en dos. */
  | { status: 'too-large' }
  /**
   * El perfil llegó a su tope de filas (413 `profile_full`): el servidor guardó lo que ya
   * existía y nada nuevo. Partir el envío o reintentar da lo mismo, y soltarlo perdería lo que
   * solo está aquí: se deja de sincronizar con la cola y el progreso del navegador intactos.
   */
  | { status: 'profile-full' }
  /**
   * El personaje no guarda progreso sin Premium (403 `profile_read_only`, S23): nada de este
   * envío se guardará mientras siga así. Las islas no dejan marcar en él; esto solo llega desde
   * una pestaña que no se enteró del cambio.
   */
  | { status: 'read-only' }
  /**
   * El envío iba a una importación (`importId`) que ya no está abierta (400 `invalid_import`,
   * UX-02): se deshizo, caducó o es de otro personaje. Lo enviado no se guardó; sin el lote sí.
   */
  | { status: 'import-closed' }
  /** Algo que no se arregla reintentando (403 de Origin, 404 de cuentas apagadas o de perfil). */
  | { status: 'stop' }

/** Segundos de un `Retry-After`: sin cabecera o ilegible, un minuto (la ventana del servidor). */
export function retryAfterMs(response: Response): number {
  const seconds = Number(response.headers.get('retry-after'))
  return (Number.isFinite(seconds) && seconds > 0 ? seconds : 60) * 1000
}

/** La dirección de /api/progress con el personaje (si lo hay) y `since` (si lo hay). */
function progressUrl(profile: string | undefined, since?: number): string {
  const query = new URLSearchParams()
  if (profile) query.set('profile', profile)
  if (since !== undefined) query.set('since', String(Math.max(0, Math.floor(since))))
  const text = query.toString()
  return text ? `${PROGRESS_URL}?${text}` : PROGRESS_URL
}

/**
 * Sin `profile`, el servidor usa el personaje principal (lo crea si hace falta); con él, ese
 * personaje del miembro (PREM-1). Con `importId`, lo que cambie queda en esa importación y se
 * puede deshacer (UX-02).
 */
export async function pushEntries(
  entries: readonly object[],
  fetcher: FetchLike,
  options: { keepalive?: boolean; profile?: string; importId?: string } = {},
): Promise<PushResult> {
  let response: Response
  try {
    response = await fetcher(PROGRESS_URL, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(options.profile && { profile: options.profile }),
        ...(options.importId && { import: options.importId }),
        entries,
      }),
      cache: 'no-store',
      ...(options.keepalive && { keepalive: true }),
    })
  } catch {
    return { status: 'retry' }
  }
  if (response.ok) {
    try {
      const body = (await response.json()) as { now?: unknown }
      return { status: 'ok', now: typeof body.now === 'number' ? body.now : Date.now() }
    } catch {
      return { status: 'ok', now: Date.now() }
    }
  }
  if (response.status === 401) return { status: 'unauthorized' }
  if (response.status === 429)
    return { status: 'rate-limited', retryAfterMs: retryAfterMs(response) }
  if (response.status === 403 && (await errorCode(response)) === 'profile_read_only') {
    return { status: 'read-only' }
  }
  if (response.status === 413) {
    return (await errorCode(response)) === 'profile_full'
      ? { status: 'profile-full' }
      : { status: 'too-large' }
  }
  if (response.status === 400) {
    // Solo un 400 que dice qué entradas fallan deja soltar algo; cualquier otro (cuerpo, perfil,
    // un intermediario) para la sincronización con la cola intacta.
    const body = await jsonBody(response)
    if (options.importId && body?.error === 'invalid_import') return { status: 'import-closed' }
    const indexes = rejectedIndexes(body, entries.length)
    return indexes ? { status: 'rejected', indexes } : { status: 'stop' }
  }
  if (response.status >= 500 || response.status === 408) return { status: 'retry' }
  return { status: 'stop' }
}

export type PullResult =
  | { status: 'ok'; now: number; entries: SyncEntry[] }
  | Exclude<
      PushResult,
      | { status: 'ok' }
      | { status: 'rejected' }
      | { status: 'too-large' }
      | { status: 'profile-full' }
      | { status: 'read-only' }
      | { status: 'import-closed' }
    >

/** Lo del servidor de ese personaje (sin él, el principal): todo, o solo lo posterior a `since` (ms). */
export async function pullEntries(
  fetcher: FetchLike,
  since?: number,
  profile?: string,
): Promise<PullResult> {
  let response: Response
  try {
    response = await fetcher(progressUrl(profile, since), {
      credentials: 'same-origin',
      cache: 'no-store',
    })
  } catch {
    return { status: 'retry' }
  }
  if (response.ok) {
    try {
      const body = (await response.json()) as { now?: unknown; entries?: unknown }
      if (!Array.isArray(body.entries) || typeof body.now !== 'number') return { status: 'retry' }
      return { status: 'ok', now: body.now, entries: body.entries.filter(isEntry) }
    } catch {
      return { status: 'retry' }
    }
  }
  if (response.status === 401) return { status: 'unauthorized' }
  if (response.status === 429)
    return { status: 'rate-limited', retryAfterMs: retryAfterMs(response) }
  if (response.status >= 500 || response.status === 408) return { status: 'retry' }
  return { status: 'stop' }
}

/** El `error` de una respuesta con cuerpo JSON, si lo trae. */
async function errorCode(response: Response): Promise<unknown> {
  try {
    return ((await response.json()) as { error?: unknown }).error
  } catch {
    return undefined
  }
}

/** El cuerpo JSON de una respuesta, si lo trae y es un objeto. */
async function jsonBody(
  response: Response,
): Promise<{ error?: unknown; indexes?: unknown } | null> {
  try {
    const body: unknown = await response.json()
    return typeof body === 'object' && body !== null ? body : null
  } catch {
    return null
  }
}

/** Las posiciones que un 400 `invalid_entries` señala, si son válidas para este envío. */
function rejectedIndexes(
  body: { error?: unknown; indexes?: unknown } | null,
  sent: number,
): number[] | null {
  if (body?.error !== 'invalid_entries' || !Array.isArray(body.indexes)) return null
  const indexes = body.indexes.filter(
    (index): index is number => Number.isInteger(index) && index >= 0 && index < sent,
  )
  return indexes.length > 0 ? indexes : null
}
