import { apiFetch } from '@/lib/site/api-fetch'

/**
 * Una llamada a /api/comentarios o al tablero (`apiFetch`: nunca lanza; sin red, status 0). Lo que
 * escribe (publicar, editar, borrar y reportar) lleva `method` y va con `keepalive`: cerrar la
 * pestaña justo después de pulsar no lo corta. El navegador admite 64 KB así, y el servidor rechaza
 * más de 8 (MAX_BODY_BYTES).
 */
export async function call<T>(
  url: string,
  write?: { method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown },
): Promise<{ status: number; data: (T & { error?: string }) | null }> {
  return apiFetch<T & { error?: string }>(url, {
    method: write?.method,
    json: write?.body,
    keepalive: write !== undefined,
    // El hilo público se guarda un minuto (thread.ts): lo decide el `Cache-Control` de cada respuesta.
    cache: 'default',
  })
}
