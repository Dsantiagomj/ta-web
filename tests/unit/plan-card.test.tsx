// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { IdentityCard } from '@/components/members/identity/IdentityCard'
import { PlanCard } from '@/components/members/suscripcion/PlanCard'

// El botón de la imagen necesita el router de Next; aquí solo importa la etiqueta del plan.
vi.mock('@/components/members/identity/AvatarButton', () => ({ AvatarButton: () => null }))

// «Suscripción» (/cuenta/suscripcion): la tarjeta del plan, tal como el prototipo
// premium-bloqueos. Nunca revela que Premium se concedió a mano.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const render = (node: React.ReactNode) => act(() => root.render(node))
const facts = () =>
  [...host.querySelectorAll('dl > div')].map((row) => [
    row.querySelector('dt')?.textContent,
    row.querySelector('dd')?.textContent,
  ])

describe('PlanCard', () => {
  it('gratis: «Tu plan», «Tu plan actual», los datos con el límite de dispositivos y «Ver Premium»', () => {
    render(<PlanCard plan="free" devices={2} />)
    expect(host.querySelector('h2')?.textContent).toBe('Tu plan')
    expect(host.querySelector('h3')?.textContent).toBe('Gratis')
    expect(host.textContent).toContain('Tu plan actual')
    expect(facts()).toEqual([
      ['Personajes', '1'],
      ['Dispositivos a la vez', '2'],
      ['Anuncios', 'Sí'],
    ])
    expect(host.textContent).toContain(
      'Premium llega muy pronto: más personajes, todos tus dispositivos, sin anuncios y mucho más.',
    )
    const link = host.querySelector('a')
    expect(link?.textContent).toBe('Ver Premium')
    expect(link?.getAttribute('href')).toBe('/premium')
  })

  it('gratis: el número de dispositivos sale de la configuración, no del texto', () => {
    render(<PlanCard plan="free" devices={1} />)
    expect(facts()[1]).toEqual(['Dispositivos a la vez', '1'])
  })

  it('premium: «Activo», los datos sin límites y sin frase de «muy pronto»', () => {
    render(<PlanCard plan="premium" devices={2} />)
    expect(host.querySelector('h3')?.textContent).toBe('Premium')
    expect(host.textContent).toContain('Activo')
    expect(facts()).toEqual([
      ['Personajes', 'Hasta 99'],
      ['Dispositivos a la vez', 'Todos'],
      ['Anuncios', 'Ninguno'],
    ])
    expect(host.textContent).not.toContain('muy pronto')
    expect(host.querySelector('a')?.textContent).toBe('Ver Premium')
  })

  it('terminado: «Premium terminado», sin fecha de fin y con «Volver a Premium»', () => {
    render(<PlanCard plan="lapsed" devices={2} />)
    expect(host.querySelector('h3')?.textContent).toBe('Gratis')
    expect(host.textContent).toContain('Premium terminado')
    expect(facts()).toEqual([
      ['Tus personajes extra', 'Se pueden ver, no editar'],
      ['Dispositivos a la vez', '2'],
    ])
    expect(host.textContent).not.toMatch(/Terminó el/)
    expect(host.querySelector('a')?.textContent).toBe('Volver a Premium')
  })

  it.each(['free', 'premium', 'lapsed'] as const)(
    '%s: nunca dice «Beta», «Torre», «Concedido» ni «Sin coste»',
    (plan) => {
      render(<PlanCard plan={plan} devices={2} />)
      expect(host.textContent).not.toMatch(/Beta|Torre|Concedid|Sin coste|precio|fundador/i)
    },
  )
})

describe('IdentityCard', () => {
  it.each([
    ['free', 'Cuenta gratis'],
    ['premium', 'Premium'],
    ['lapsed', 'Premium terminado'],
  ] as const)('%s: la etiqueta «%s» va bajo el nombre', (plan, label) => {
    render(
      <IdentityCard
        name="Lin"
        email="lin@correo.com"
        avatar={null}
        memberSince="2026-12-01T00:00:00Z"
        plan={plan}
        people={[]}
      />,
    )
    const tag = host.querySelector('.mb-id__plan .mb-tag')
    expect(tag?.textContent).toBe(label)
    const name = host.querySelector('.mb-id__name')
    expect(name?.nextElementSibling?.classList.contains('mb-id__plan')).toBe(true)
  })
})
