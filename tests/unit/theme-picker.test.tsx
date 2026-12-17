import { readFileSync } from 'node:fs'

import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { EMBLEM_ART } from '@/components/brand/emblem-art'
import { themeNames, themePickerLabel } from '@/components/theme-picker/strings'
import { ThemePicker } from '@/components/theme-picker/ThemePicker'
import type { Mode, Theme } from '@/lib/theme/theme'

// El selector de tema de la cabecera (DESIGN.md, Theme picker), tal como lo pinta el servidor.

const markup = (theme: Theme, mode: Mode = 'dark') =>
  renderToStaticMarkup(<ThemePicker initialTheme={theme} initialMode={mode} />)

describe('ThemePicker (Apariencia)', () => {
  it('es un botón de engranaje con el nombre del tema y del modo actuales', () => {
    const html = markup('arcano')
    expect(html).toContain('aria-label="Apariencia: Torrente Arcano, modo oscuro"')
    expect(markup('bonta', 'light')).toContain('aria-label="Apariencia: Bonta, modo claro"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('aria-expanded="false"')
    // Un botón de icono como los demás: sin flecha ni sombrero.
    expect(html).toMatch(/class="ib tp-btn"/)
    expect(html).toContain('class="tp-gear"')
    expect(html).not.toContain('tp-chev')
    const controls = /aria-controls="([^"]+)"/.exec(html)?.[1]
    expect(controls).toBeTruthy()
    expect(html).toContain(`id="${controls}"`)
  })

  it('el desplegable lleva la fila «Modo» con el interruptor de siempre y el nombre del modo', () => {
    const html = markup('amakna')
    expect(html).toContain('>Modo</b>')
    expect(html).toContain('data-mode-name="">Oscuro</span>')
    expect(markup('amakna', 'light')).toContain('data-mode-name="">Claro</span>')
    expect(html.match(/class="mode-switch"/g)).toHaveLength(1)
    expect(html.indexOf('class="mode-switch"')).toBeGreaterThan(html.indexOf('class="tp-pop"'))
  })

  it('ofrece los temas en orden, con el actual marcado: los gratis y debajo los de Premium', () => {
    const html = markup('bonta')
    const items = [...html.matchAll(/role="menuitemradio"[^>]*aria-checked="(true|false)"/g)]
    expect(items.map(([, checked]) => checked)).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
    ])
    // Solo el marcado entra con Tab; el resto, con las flechas.
    const tabs = [...html.matchAll(/role="menuitemradio"[^>]*tabindex="(-?\d)"/g)].map((m) => m[1])
    expect(tabs).toEqual(['-1', '-1', '0', '-1', '-1'])
    const names = [
      ...html.matchAll(/<span class="tp-name" aria-hidden="true">([^<]+)<\/span>/g),
    ].map(([, n]) => n)
    expect(names).toEqual(['Amakna', 'Arcano', 'Bonta', 'Brâkmar', 'Ocre'])
    expect(html).toContain('data-theme="ocre"')
  })

  it('dos menús: «Tema» con Amakna y Arcano, «Premium» con Bonta, Brâkmar y Ocre', () => {
    const html = markup('amakna')
    const menus = [...html.matchAll(/role="menu" aria-labelledby="([^"]+)"/g)].map((m) => m[1])
    expect(menus).toHaveLength(2)
    const label = (id: string) => new RegExp(`id="${id}"[^>]*>([^<]+)<`).exec(html)?.[1]
    expect(menus.map(label)).toEqual(['Tema', 'Premium'])
    const [free, premium] = html.split(`aria-labelledby="${menus[1]}"`)
    expect([...free.matchAll(/data-set-theme="(\w+)"/g)].map((m) => m[1])).toEqual([
      'amakna',
      'arcano',
    ])
    expect([...premium.matchAll(/data-set-theme="(\w+)"/g)].map((m) => m[1])).toEqual([
      'bonta',
      'brakmar',
      'ocre',
    ])
  })

  it('los de Premium llegan bloqueados, con el candado y una frase, nunca el color solo', () => {
    const html = markup('amakna')
    for (const theme of ['bonta', 'brakmar', 'ocre']) {
      expect(html).toMatch(new RegExp(`aria-disabled="true"[^>]*data-set-theme="${theme}"`))
    }
    for (const theme of ['amakna', 'arcano']) {
      expect(html).not.toMatch(new RegExp(`aria-disabled="true"[^>]*data-set-theme="${theme}"`))
    }
    expect(html).toMatch(
      /class="tp-lock"[^>]*>.*Estos temas son de Premium\..*href="\/premium"[^>]*>Ver Premium</,
    )
    // La frase describe cada muestra bloqueada.
    const lockId = /class="tp-lock" id="([^"]+)"/.exec(html)?.[1]
    expect(lockId).toBeTruthy()
    expect(html.match(new RegExp(`aria-describedby="${lockId}"`, 'g'))).toHaveLength(3)
  })

  it('«Arcano» se ve corto pero su nombre accesible es el completo', () => {
    const html = markup('amakna')
    expect(html).toMatch(/aria-label="Torrente Arcano"[^>]*data-set-theme="arcano"/)
  })

  it('cada muestra lleva su tema y el modo actual, para que sus tokens se resuelvan', () => {
    const html = markup('amakna', 'light')
    for (const theme of ['amakna', 'arcano', 'bonta', 'brakmar', 'ocre']) {
      expect(html).toContain(`data-theme="${theme}" data-mode="light"`)
    }
  })

  it('dibuja el sombrero del emblema en cada muestra', () => {
    expect(markup('amakna').split(EMBLEM_ART.hat).length - 1).toBe(5)
  })

  it('el desplegable empieza cerrado', () => {
    expect(markup('amakna')).toMatch(/class="tp-pop"[^>]*hidden=""/)
  })
})

describe('strings del selector', () => {
  it('nombra cada tema, el Ocre incluido', () => {
    expect(themeNames).toEqual({
      amakna: 'Amakna',
      arcano: 'Torrente Arcano',
      bonta: 'Bonta',
      brakmar: 'Brâkmar',
      ocre: 'Ocre',
    })
    expect(themePickerLabel('brakmar', 'dark')).toBe('Apariencia: Brâkmar, modo oscuro')
    expect(themePickerLabel('ocre', 'light')).toBe('Apariencia: Ocre, modo claro')
  })
})

describe('el JavaScript del selector', () => {
  // Las páginas de guía están al borde de sus 150 KB (AGENTS.md, Next rules): el selector se
  // pinta en el servidor y su lógica llega con import() al primer uso.
  it('no es una isla: se pinta en el servidor', () => {
    const source = readFileSync('src/components/theme-picker/ThemePicker.tsx', 'utf8')
    expect(source).not.toMatch(/['"]use client['"]/)
  })

  it('la isla de la cabecera carga picker-ui solo con import()', () => {
    const island = readFileSync('src/components/site/HeaderIsland.tsx', 'utf8')
    expect(island).toContain("import('../theme-picker/picker-ui')")
    expect(island).not.toMatch(/^import .*picker-ui/m)
  })
})
