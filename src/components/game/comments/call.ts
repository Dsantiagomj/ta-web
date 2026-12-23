const JSON_HEADERS = { 'Content-Type': 'application/json' }

/**
 * Una llamada a /api/comentarios: nunca lanza; sin red, status 0. Lo que escribe (publicar, editar,
 * borrar y reportar) lleva `method` y va con `keepalive`: cerrar la pestaña justo después de pulsar
 * no lo corta. El navegador admite 64 KB así, y el servidor rechaza más de 8 (MAX_BODY_BYTES).
 */
export async function call<T>(
  url: string,
  write?: { method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown },
): Promise<{ status: number; data: (T & { error?: string }) | null }> {
  try {
    const response = await fetch(url, {
      method: write?.method,
      headers: write?.body === undefined ? undefined : JSON_HEADERS,
      body: write?.body === undefined ? undefined : JSON.stringify(write.body),
      credentials: 'same-origin',
      keepalive: write !== undefined,
    })
    const data = response.status === 204 ? null : await response.json().catch(() => null)
    return { status: response.status, data }
  } catch {
    return { status: 0, data: null }
  }
}
