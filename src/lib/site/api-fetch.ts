// Una llamada de una isla a `/api/*` (SA-42): con la sesión de esta web, sin caché y con JSON de
// ida y vuelta. Nunca lanza: sin red, el estado es 0. Qué hacer con cada estado y con qué palabras
// decirlo es de quien llama. No la usan lo que recibe el `fetch` de fuera (la sincronización del
// progreso) ni lo que baja otra cosa que JSON. Lo público que sí se guarda en caché lleva
// `cache: 'default'` (comments/thread.ts).

export interface ApiReply<T> {
  ok: boolean
  /** El del servidor, o 0 si no contestó. */
  status: number
  /** El cuerpo ya leído; `null` si no hay o no es JSON. */
  data: (T & { error?: unknown }) | null
}

/** `json` es el cuerpo que se envía. Para un tiempo límite, `signal: AbortSignal.timeout(ms)`. */
export async function apiFetch<T = object>(
  url: string,
  {
    json,
    headers,
    ...init
  }: Omit<RequestInit, 'headers'> & {
    json?: unknown
    headers?: Record<string, string>
  } = {},
): Promise<ApiReply<T>> {
  try {
    const response = await fetch(url, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...init,
      ...(json === undefined
        ? headers && { headers }
        : {
            headers: { 'content-type': 'application/json', ...headers },
            body: JSON.stringify(json),
          }),
    })
    const data = response.status === 204 ? null : await response.json().catch(() => null)
    return { ok: response.ok, status: response.status, data }
  } catch {
    return { ok: false, status: 0, data: null }
  }
}
