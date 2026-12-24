// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PremiumPage } from '@/components/premium/PremiumPage'

// /premium (ISR): el mismo HTML para todos. «Muy pronto», la tabla Gratis y Premium con cada
// función Premium del backlog y ninguna palabra sobre cómo se concedió Premium.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  act(() => root.render(<PremiumPage discordUrl="https://discord.gg/x" freeDevices={2} />))
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('el regalo de Navidad', () => {
  it('lo cuenta la tarjeta «Muy pronto» solo mientras está abierto', () => {
    expect(host.querySelector('.pr__gift')).toBeNull()
    act(() => root.render(<PremiumPage discordUrl="https://discord.gg/x" freeDevices={2} gift />))
    expect(host.querySelector('.pr__soon .pr__gift')?.textContent).toBe(
      'Regalo de Navidad: todas las cuentas tienen Premium hasta el 31 de diciembre, también las nuevas.',
    )
  })
})

const ROWS = [
  'Personajes',
  'Dispositivos a la vez',
  'Anuncios',
  'Misiones hechas en toda la web',
  'Seguir donde ibas',
  'Mi equipo',
  'Planificador de Dofus',
  'Lista de compras',
  'Notas en los pasos',
  'Avisos de guías',
  'Guías sin conexión',
  'Guía encima del juego',
  'Archimonstruos',
  'Checklists en grupo',
  'Temas Premium',
]

describe('PremiumPage', () => {
  it('el título es Premium y la tarjeta dice «Muy pronto» con el Discord', () => {
    expect(host.querySelector('h1')?.textContent).toBe('Premium')
    expect(host.textContent).toContain('Muy pronto')
    expect(host.textContent).toContain('Próximamente')
    const link = [...host.querySelectorAll('a')].find((a) =>
      a.textContent?.startsWith('Unirme al Discord'),
    )
    expect(link?.getAttribute('href')).toBe('https://discord.gg/x')
    // Discord es otra web: otra pestaña, sin acceso a esta y avisado al lector de pantalla.
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener')
    expect(link?.querySelector('.sr-only')).not.toBeNull()
    expect(host.textContent).not.toContain('Ya eres Premium')
  })

  it('la tabla lista cada función Premium del backlog', () => {
    const headers = [...host.querySelectorAll('[role="rowheader"] strong')].map(
      (el) => el.textContent,
    )
    expect(headers).toEqual(ROWS)
  })

  it('las filas de Premium llevan una marca «Incluido», nunca «En camino»', () => {
    expect(host.querySelectorAll('[aria-label="Incluido"]')).toHaveLength(12)
    expect(host.textContent).not.toContain('En camino')
  })

  it('Personajes dice el tope de Premium (SA-10)', () => {
    const cells = [...host.querySelectorAll('[role="row"]')][1]?.querySelectorAll('[role="cell"]')
    expect([...(cells ?? [])].map((cell) => cell.textContent)).toEqual(['1', 'Hasta 99'])
  })

  it('el número de dispositivos sale de la configuración', () => {
    const cells = [...host.querySelectorAll('[role="row"]')][2]?.querySelectorAll('[role="cell"]')
    expect(cells?.[0]?.textContent).toBe('2')
    expect(host.textContent).toContain('tu sesión abierta en 2 dispositivos')
  })

  it('el aviso del límite habla de los dispositivos que hay: 2 hoy, 1 con los cobros', () => {
    const notice = () => host.querySelector('[role="note"]')?.textContent
    expect(notice()).toContain('Si entras en un tercero, cerramos la sesión del más antiguo.')
    act(() => root.render(<PremiumPage discordUrl="https://discord.gg/x" freeDevices={1} />))
    expect(notice()).toContain('tu sesión abierta en 1 dispositivo')
    expect(notice()).not.toContain('1 dispositivos')
    expect(notice()).toContain('Si entras en otro, cerramos la sesión del más antiguo.')
  })

  it('no revela cómo se concedió Premium ni habla de cobros', () => {
    expect(host.textContent).not.toMatch(/Beta|Concedido|Sin coste|fundador|pagos|precio/i)
  })

  it('el módulo de la ruta no importa sesión, visor ni derechos', () => {
    const dir = path.resolve(__dirname, '../../src/app/(frontend)/premium/[[...ruta]]')
    const source = readFileSync(path.join(dir, 'page.tsx'), 'utf8')
    expect(source).not.toMatch(/members\/(viewer|auth|entitlements|require-member)/)
  })
})
