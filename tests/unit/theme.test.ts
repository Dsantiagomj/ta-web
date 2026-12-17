import { describe, expect, it } from 'vitest'

import {
  DEFAULT_MODE,
  DEFAULT_THEME,
  FREE_THEMES,
  MODE_COOKIE,
  modeCookie,
  resolveMode,
  resolveTheme,
  THEME_COOKIE,
  themeCookie,
  THEMES,
} from '@/lib/theme/theme'
import { PREMIUM_HINT_COOKIE, PREMIUM_THEMES } from '@/lib/theme/premium-themes'

describe('resolveMode', () => {
  it('acepta dark y light', () => {
    expect(resolveMode('dark')).toBe('dark')
    expect(resolveMode('light')).toBe('light')
  })

  it('vuelve a oscuro con un valor ausente o desconocido', () => {
    expect(DEFAULT_MODE).toBe('dark')
    expect(resolveMode(undefined)).toBe('dark')
    expect(resolveMode('')).toBe('dark')
    expect(resolveMode('sepia')).toBe('dark')
    expect(resolveMode('LIGHT')).toBe('dark')
  })
})

describe('resolveTheme', () => {
  it('da Amakna a quien no tiene tema guardado', () => {
    expect(DEFAULT_THEME).toBe('amakna')
    expect(resolveTheme(undefined, { premium: false })).toBe('amakna')
    expect(resolveTheme(undefined, { premium: true })).toBe('amakna')
  })

  it('ofrece gratis Amakna y Arcano, en ese orden, con o sin Premium', () => {
    expect(FREE_THEMES).toEqual(['amakna', 'arcano'])
    for (const theme of FREE_THEMES) {
      expect(resolveTheme(theme, { premium: false })).toBe(theme)
      expect(resolveTheme(theme, { premium: true })).toBe(theme)
    }
  })

  it('Bonta, Brâkmar y Ocre son de Premium: sin el derecho, Amakna', () => {
    expect(PREMIUM_THEMES).toEqual(['bonta', 'brakmar', 'ocre'])
    expect(THEMES).toEqual(expect.arrayContaining([...FREE_THEMES, ...PREMIUM_THEMES]))
    expect(THEMES).toHaveLength(FREE_THEMES.length + PREMIUM_THEMES.length)
    for (const theme of PREMIUM_THEMES) {
      expect(resolveTheme(theme, { premium: true })).toBe(theme)
      expect(resolveTheme(theme, { premium: false })).toBe('amakna')
    }
  })

  it('ignora temas que no existen', () => {
    expect(resolveTheme('frigost', { premium: true })).toBe('amakna')
    expect(resolveTheme('BONTA', { premium: false })).toBe('amakna')
    expect(resolveTheme('', { premium: false })).toBe('amakna')
  })
})

describe('modeCookie', () => {
  it('guarda el modo un año para todo el sitio', () => {
    expect(MODE_COOKIE).toBe('ta-mode')
    expect(modeCookie('light')).toBe('ta-mode=light; Path=/; Max-Age=31536000; SameSite=Lax')
  })
})

describe('themeCookie', () => {
  it('guarda el tema un año para todo el sitio, como el modo', () => {
    expect(THEME_COOKIE).toBe('ta-theme')
    expect(themeCookie('arcano')).toBe('ta-theme=arcano; Path=/; Max-Age=31536000; SameSite=Lax')
    // Un tema de Premium también se guarda: elegirlo es cosa del miembro; pintarlo, del derecho.
    expect(themeCookie('bonta')).toBe('ta-theme=bonta; Path=/; Max-Age=31536000; SameSite=Lax')
  })

  it('la pista de Premium tiene su propia cookie', () => {
    expect(PREMIUM_HINT_COOKIE).toBe('ta-premium')
  })
})
