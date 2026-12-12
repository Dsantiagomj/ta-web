// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { applyModePreference, currentModePreference, systemMode } from '@/lib/theme/mode-client'

// S7. El modo que escoge el visitante: claro, oscuro o «Sistema». Se guarda en la cookie y en
// localStorage; data-mode siempre es claro u oscuro, y data-mode-pref marca «Sistema».
let prefersLight = false
const changeListeners: (() => void)[] = []

beforeEach(() => {
  prefersLight = false
  changeListeners.length = 0
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    get matches() {
      return media === '(prefers-color-scheme: light)' && prefersLight
    },
    addEventListener: (_: string, listener: () => void) => changeListeners.push(listener),
  }))
  document.documentElement.setAttribute('data-mode', 'dark')
  document.documentElement.removeAttribute('data-mode-pref')
  document.cookie = 'ta-mode=; Path=/; Max-Age=0'
  localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('applyModePreference', () => {
  it('un modo explícito: data-mode, cookie y localStorage, sin data-mode-pref', () => {
    document.documentElement.setAttribute('data-mode-pref', 'system')

    applyModePreference('light')

    expect(document.documentElement.getAttribute('data-mode')).toBe('light')
    expect(document.documentElement.hasAttribute('data-mode-pref')).toBe(false)
    expect(document.cookie).toContain('ta-mode=light')
    expect(localStorage.getItem('ta-mode')).toBe('light')
    expect(currentModePreference()).toBe('light')
  })

  it('«Sistema»: pinta el del sistema, guarda system y lo sigue si cambia', () => {
    prefersLight = true

    applyModePreference('system')

    expect(document.documentElement.getAttribute('data-mode')).toBe('light')
    expect(document.documentElement.getAttribute('data-mode-pref')).toBe('system')
    expect(document.cookie).toContain('ta-mode=system')
    expect(localStorage.getItem('ta-mode')).toBe('system')
    expect(currentModePreference()).toBe('system')

    prefersLight = false
    for (const listener of changeListeners) listener()
    expect(document.documentElement.getAttribute('data-mode')).toBe('dark')
  })

  it('tras escoger un modo explícito, un cambio del sistema ya no lo toca', () => {
    applyModePreference('system')
    applyModePreference('dark')

    prefersLight = true
    for (const listener of changeListeners) listener()

    expect(document.documentElement.getAttribute('data-mode')).toBe('dark')
  })
})

describe('systemMode', () => {
  it('claro si el sistema lo pide; si no, oscuro', () => {
    expect(systemMode()).toBe('dark')
    prefersLight = true
    expect(systemMode()).toBe('light')
  })
})
