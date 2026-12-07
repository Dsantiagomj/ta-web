import { describe, expect, it } from 'vitest'

import {
  DOCUMENT_HEADERS,
  SECURITY_HEADERS,
  STATIC_ASSET_HEADERS,
  securityHeaders,
} from '@/lib/site/security-headers'

// Una auditoría externa (2026-12-07) vio que ninguna respuesta llevaba cabeceras de seguridad.

const value = (key: string) => SECURITY_HEADERS.find((header) => header.key === key)?.value

describe('securityHeaders', () => {
  it('nosniff en todas las rutas; las de documento, en todas menos /_next/static', async () => {
    // Los chunks de /_next/static no se enmarcan ni navegan: HSTS, X-Frame-Options,
    // Referrer-Policy y Permissions-Policy no hacen nada en ellos y sumaban unos 200 bytes por
    // script al presupuesto de JS (lighthouserc.cjs cuenta bytes transferidos, cabeceras incluidas).
    expect(await securityHeaders()).toEqual([
      { source: '/:path*', headers: STATIC_ASSET_HEADERS },
      { source: '/:path((?!_next/static/).*)', headers: DOCUMENT_HEADERS },
    ])
    expect(STATIC_ASSET_HEADERS).toEqual([{ key: 'X-Content-Type-Options', value: 'nosniff' }])
    expect(SECURITY_HEADERS).toEqual([...STATIC_ASSET_HEADERS, ...DOCUMENT_HEADERS])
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
