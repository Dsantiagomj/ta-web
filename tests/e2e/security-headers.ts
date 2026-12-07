import { expect } from '@playwright/test'

/** Cabeceras de seguridad de un documento de la app (src/lib/site/security-headers.ts). */
export function expectSecurityHeaders(headers: Record<string, string>, path: string): void {
  expect(headers['strict-transport-security'], path).toBe('max-age=31536000')
  expect(headers['x-content-type-options'], path).toBe('nosniff')
  expect(headers['x-frame-options'], path).toBe('SAMEORIGIN')
  expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin')
  expect(headers['permissions-policy'], path).toBe(
    'camera=(), microphone=(), geolocation=(), payment=()',
  )
  expect(headers['x-powered-by'], path).toBeUndefined()
}
