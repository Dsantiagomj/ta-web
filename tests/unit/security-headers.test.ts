import { describe, expect, it } from 'vitest'

import { SECURITY_HEADERS, securityHeaders } from '@/lib/site/security-headers'

// Una auditoría externa (2026-12-07) vio que ninguna respuesta llevaba cabeceras de seguridad.

const value = (key: string) => SECURITY_HEADERS.find((header) => header.key === key)?.value

describe('securityHeaders', () => {
  it('las pone en todas las rutas', async () => {
    expect(await securityHeaders()).toEqual([{ source: '/:path*', headers: SECURITY_HEADERS }])
  })

  it('obliga HTTPS un año, sin subdominios ni preload', () => {
    expect(value('Strict-Transport-Security')).toBe('max-age=31536000')
  })

  it('no deja adivinar tipos, ni enmarcar la web en otro dominio', () => {
    expect(value('X-Content-Type-Options')).toBe('nosniff')
    // SAMEORIGIN, no DENY: la vista previa del panel enmarca la web en el mismo dominio.
    expect(value('X-Frame-Options')).toBe('SAMEORIGIN')
  })

  it('no pasa la ruta completa a otros dominios y apaga lo que la web no usa', () => {
    expect(value('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
    expect(value('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=(), payment=()')
  })
})
