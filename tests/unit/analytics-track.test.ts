// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'

import { track } from '@/lib/analytics/track'

// ANA-1: los eventos del embudo de cuentas salen por `window.taTrack`, que pone el script de
// Umami. Nada que identifique a la persona viaja nunca a Umami (S9).
afterEach(() => {
  delete window.taTrack
})

describe('track', () => {
  it('pasa el nombre y los datos a window.taTrack', () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    track('signup_start', { method: 'google' })
    expect(taTrack).toHaveBeenCalledWith('signup_start', { method: 'google' })
  })

  it('sin datos manda solo el nombre', () => {
    const taTrack = vi.fn()
    window.taTrack = taTrack
    track('import_offered')
    expect(taTrack).toHaveBeenCalledWith('import_offered', undefined)
  })

  it.each(['ana@ejemplo.com', ' ana@ejemplo.com ', 'ANA@EJEMPLO.ES', 'correo: ana@x.co'])(
    'quita un valor con forma de correo (%s) y deja el resto',
    (email) => {
      const taTrack = vi.fn()
      window.taTrack = taTrack
      track('signup_done', { method: 'email', email, rows: 3 })
      expect(taTrack).toHaveBeenCalledWith('signup_done', { method: 'email', rows: 3 })
    },
  )

  it('sin Umami (desarrollo o sin configurar) no hace nada', () => {
    expect(() => track('signup_start', { method: 'email' })).not.toThrow()
  })

  it('un fallo de Umami nunca rompe la pantalla', () => {
    window.taTrack = () => {
      throw new Error('caído')
    }
    expect(() => track('import_done', { rows: 1 })).not.toThrow()
  })
})
