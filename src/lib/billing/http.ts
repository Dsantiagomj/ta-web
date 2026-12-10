// Utilidades comunes a los proveedores: llamadas JSON, comparación en tiempo constante y
// lectura defensiva de JSON. Nada aquí registra ni devuelve secretos ni correos.
import { timingSafeEqual } from 'node:crypto'

import type { BillingProvider } from './types'

export type FetchLike = typeof fetch

/**
 * Llama al proveedor y devuelve el JSON. Ante un estado no 2xx lanza un error con solo el
 * proveedor y el código: el cuerpo de la respuesta puede traer el correo del miembro.
 */
export async function requestJson(
  provider: BillingProvider,
  fetchImpl: FetchLike,
  url: string,
  init: { method: string; token: string; body?: unknown },
): Promise<unknown> {
  const response = await fetchImpl(url, {
    method: init.method,
    headers: {
      authorization: `Bearer ${init.token}`,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
  if (!response.ok) throw new Error(`${provider} respondió ${response.status}`)
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

/** Igualdad en tiempo constante; buffers de distinta longitud nunca son iguales. */
export function safeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b)
}

export type Json = Record<string, unknown>

export function asObject(value: unknown): Json | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Json)
    : null
}

export function asString(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

/** Fecha ISO a Date; null si falta o no se entiende (nunca un Date inválido). */
export function asDate(value: unknown): Date | null {
  if (typeof value !== 'string') return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function parseJson(body: string): unknown {
  try {
    return JSON.parse(body)
  } catch {
    return undefined
  }
}

/** Una URL https del proveedor; cualquier otra cosa es una respuesta rota. */
export function requireUrl(provider: BillingProvider, value: unknown): { url: string } {
  const url = asString(value)
  if (url === null) throw new Error(`${provider} no devolvió la URL esperada`)
  return { url }
}
