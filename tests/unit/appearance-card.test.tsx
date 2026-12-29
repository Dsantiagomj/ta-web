// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { AppearanceCard } from '@/components/members/perfil/AppearanceCard'
import type { ModePreference, Theme } from '@/lib/theme/theme'

// S7, Apariencia en Perfil: el modo con miniaturas (Claro, Oscuro, Sistema) y los temas con el
// emblema. Escoger aplica en el <html> y guarda la cookie; lo que cambia la cabecera se refleja.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root
let host: HTMLElement
const html = document.documentElement

async function render(
  initialMode: ModePreference = 'dark',
  initialTheme: Theme = 'amakna',
  premium = false,
) {
  html.setAttribute('data-mode', initialMode === 'light' ? 'light' : 'dark')
  if (initialMode === 'system') html.setAttribute('data-mode-pref', 'system')
  html.setAttribute('data-theme', initialTheme)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () =>
    root.render(
      <AppearanceCard initialMode={initialMode} initialTheme={initialTheme} premium={premium} />,
    ),
  )
}

const radio = (label: string) =>
  [...host.querySelectorAll<HTMLLabelElement>('label')]
    .find((l) => l.textContent?.trim() === label || l.querySelector('input')?.ariaLabel === label)
    ?.querySelector('input') as HTMLInputElement

async function choose(label: string) {
  await act(async () => radio(label).click())
}

beforeEach(() => {
  html.removeAttribute('data-mode-pref')
  document.cookie = 'ta-mode=; Max-Age=0; Path=/'
  document.cookie = 'ta-theme=; Max-Age=0; Path=/'
})

afterEach(async () => {
  await act(async () => root.unmount())
  host.remove()
})

describe('modo', () => {
  it('marca el guardado y tiene una miniatura por modo; Sistema lleva las dos', async () => {
    await render('dark')
    expect(radio('Oscuro').checked).toBe(true)
    expect(radio('Claro').checked).toBe(false)
    const shots = [...host.querySelectorAll('.mb-mode__shot')]
    expect(shots.map((s) => s.querySelectorAll('img').length)).toEqual([1, 1, 2])
    expect(shots[0]!.querySelector('img')!.getAttribute('src')).toBe(
      '/img/cuenta/inicio-claro.webp',
    )
  })

  it('Claro lo aplica en el <html> y lo guarda en la cookie', async () => {
    await render('dark')
    await choose('Claro')
    expect(html.getAttribute('data-mode')).toBe('light')
    expect(html.hasAttribute('data-mode-pref')).toBe(false)
    expect(document.cookie).toContain('ta-mode=light')
    expect(radio('Claro').checked).toBe(true)
  })

  it('Sistema marca data-mode-pref y guarda «system»', async () => {
    await render('light')
    await choose('Sistema')
    expect(html.getAttribute('data-mode-pref')).toBe('system')
    expect(document.cookie).toContain('ta-mode=system')
    expect(radio('Sistema').checked).toBe(true)
  })

  it('si la cabecera cambia el modo, la tarjeta lo refleja', async () => {
    await render('dark')
    await act(async () => {
      html.setAttribute('data-mode', 'light')
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(radio('Claro').checked).toBe(true)
  })
})

describe('tema', () => {
  it('una muestra por tema con el emblema, pintada en el modo que se ve', async () => {
    await render('light', 'bonta', true)
    const swatches = [...host.querySelectorAll<HTMLElement>('.mb-theme .tp-sw')]
    expect(swatches.map((s) => s.dataset.theme)).toEqual([
      'amakna',
      'arcano',
      'bonta',
      'brakmar',
      'ocre',
    ])
    expect(swatches.every((s) => s.dataset.mode === 'light' && s.querySelector('svg'))).toBe(true)
    // Cada uno, sobre el merkasako que pone en la cuenta.
    const rooms = [...host.querySelectorAll('.mb-theme__room > img')]
    expect(rooms.map((room) => room.getAttribute('src'))).toEqual(
      swatches.map((s) => `/img/cuenta/sala-${s.dataset.theme}-320.avif`),
    )
    expect(radio('Bonta').checked).toBe(true)
  })

  it('escoger un tema lo aplica y lo guarda', async () => {
    await render('dark', 'amakna')
    await choose('Arcano')
    expect(html.getAttribute('data-theme')).toBe('arcano')
    expect(document.cookie).toContain('ta-theme=arcano')
    expect(radio('Arcano').checked).toBe(true)
  })
})

describe('los temas de Premium', () => {
  it('sin Premium salen desactivados y el candado lleva a /premium', async () => {
    await render('dark', 'amakna')
    expect(['Amakna', 'Arcano'].map((t) => radio(t).disabled)).toEqual([false, false])
    expect(['Bonta', 'Brâkmar', 'Ocre'].map((t) => radio(t).disabled)).toEqual([true, true, true])
    const lock = host.querySelector('.mb-lock')!
    expect(lock.textContent).toContain('Estos temas son de Premium.')
    expect(lock.querySelector('a')!.getAttribute('href')).toBe('/premium')
    expect(host.querySelectorAll('.mb-theme--locked')).toHaveLength(3)
  })

  it('sin Premium, un tema de Premium en el <html> (pista falsa) no marca su radio bloqueada', async () => {
    await render('dark', 'amakna')
    await act(async () => {
      html.setAttribute('data-theme', 'ocre')
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(radio('Ocre').checked).toBe(false)
    expect(radio('Amakna').checked).toBe(true)
  })

  it('con Premium se escogen como los demás y no hay candado', async () => {
    await render('dark', 'amakna', true)
    expect(radio('Ocre').disabled).toBe(false)
    expect(host.querySelector('.mb-lock')).toBeNull()
    await choose('Ocre')
    expect(html.getAttribute('data-theme')).toBe('ocre')
    expect(document.cookie).toContain('ta-theme=ocre')
    expect(radio('Ocre').checked).toBe(true)
  })
})
