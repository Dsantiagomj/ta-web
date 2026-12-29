// @vitest-environment happy-dom
import { act, type ComponentProps } from 'react'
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
const plan = (props: Partial<ComponentProps<typeof PlanCard>>) =>
  render(<PlanCard plan="free" devices={2} importArt={null} {...props} />)
/** Los tres datos tal como se leen: el de hoy y, si cambia, el de Premium. */
const facts = () =>
  [...host.querySelectorAll('.mb-plan__fact')].map((row) => [
    row.querySelector('h3')?.textContent,
    row.querySelector('p')?.textContent,
  ])
const cta = () => host.querySelector('.mb-btn')

describe('PlanCard', () => {
  it('gratis: «Tu plan actual», lo que tiene junto a lo de Premium y «Ver Premium»', () => {
    plan({})
    expect(host.querySelector('h2')?.textContent).toBe('Tu plan: Gratis')
    expect(host.textContent).toContain('Tu plan actual')
    expect(facts()).toEqual([
      ['Personajes', '1, con Premium: Hasta 99'],
      ['Dispositivos a la vez', '2, con Premium: Todos'],
      ['Anuncios', 'Sí, con Premium: Ninguno'],
    ])
    expect(host.textContent).toContain(
      'Premium llega muy pronto: más personajes, todos tus dispositivos, sin anuncios y mucho más.',
    )
    expect(cta()?.textContent).toBe('Ver Premium')
    expect(cta()?.getAttribute('href')).toBe('/premium')
    expect(host.textContent).toContain('Lo que abre Premium')
  })

  it('gratis: el número de dispositivos sale de la configuración, no del texto', () => {
    plan({ devices: 1 })
    expect(facts()[1]).toEqual(['Dispositivos a la vez', '1, con Premium: Todos'])
  })

  it('premium: «Activo», solo lo que tiene, sin frase de «muy pronto» ni botón', () => {
    plan({ plan: 'premium' })
    expect(host.querySelector('h2')?.textContent).toBe('Tu plan: Premium')
    expect(host.textContent).toContain('Activo')
    expect(facts()).toEqual([
      ['Personajes', 'Hasta 99'],
      ['Dispositivos a la vez', 'Todos'],
      ['Anuncios', 'Ninguno'],
    ])
    expect(host.textContent).not.toContain('muy pronto')
    expect(host.textContent).toContain('Lo que ya es tuyo')
    expect(cta()).toBeNull()
    expect(host.querySelector('a')?.textContent).toBe('Ver todo lo que incluye')
  })

  it('terminado: «Premium terminado», los extra se ven, y «Volver a Premium»', () => {
    plan({ plan: 'lapsed' })
    expect(host.querySelector('h2')?.textContent).toBe('Tu plan: Gratis')
    expect(host.textContent).toContain('Premium terminado')
    expect(facts()[0]).toEqual([
      'Personajes',
      'Los extra se ven, no se editan, con Premium: Hasta 99',
    ])
    expect(host.textContent).toContain('Tu progreso sigue guardado.')
    expect(host.textContent).not.toMatch(/Terminó el/)
    expect(cta()?.textContent).toBe('Volver a Premium')
  })

  it.each(['free', 'premium', 'lapsed'] as const)(
    '%s: nunca dice «Beta», «Torre», «Concedido» ni «Sin coste»',
    (which) => {
      plan({ plan: which })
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
