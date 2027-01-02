// @vitest-environment happy-dom
import type { ComponentProps } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { KofiSupport } from '@/components/members/suscripcion/KofiSupport'
import { PlanCard } from '@/components/members/suscripcion/PlanCard'
import { supportTiers } from '@/components/members/suscripcion/support-strings'
import { PremiumPage } from '@/components/premium/PremiumPage'

// Cómo se consigue Premium con una donación en Ko-fi, en «Suscripción» y en /premium. Con las
// donaciones apagadas las dos páginas siguen como antes («Muy pronto»): plan-card y premium-page.

function screen(node: React.ReactNode) {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(node)
  return host
}
const hrefs = (host: Element) =>
  [...host.querySelectorAll('a')].map((link) => link.getAttribute('href'))

describe('KofiSupport', () => {
  const support = (props: Partial<ComponentProps<typeof KofiSupport>> = {}) =>
    screen(
      <KofiSupport
        plan="free"
        endsAt={null}
        code="TA-ABCD2345"
        url="https://ko-fi.test/torre"
        {...props}
      />,
    )

  it('dice lo que da cada importe, con el código para el mensaje y Ko-fi en otra pestaña', () => {
    const host = support()
    expect(host.querySelector('h2')?.textContent).toBe('Cómo tener Premium')
    expect([...host.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      '4 € 30 días',
      '10 € 3 meses',
      '19 € 6 meses',
      '36 € 12 meses',
    ])
    expect(host.querySelector('code')?.textContent).toBe('TA-ABCD2345')
    expect(host.querySelector('button')?.getAttribute('aria-label')).toBe('Copiar el código')
    const link = host.querySelector('a')
    expect(link?.getAttribute('href')).toBe('https://ko-fi.test/torre')
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener')
  })

  it('con Premium dice hasta cuándo, en la hora de España', () => {
    const host = support({ plan: 'premium', endsAt: new Date('2027-01-28T23:30:00Z') })
    expect(host.querySelector('h2')?.textContent).toBe('Suma más días')
    expect(host.textContent).toContain('Tu Premium va hasta el 29 de enero de 2027.')
  })

  it('con Premium terminado habla de volver', () => {
    expect(support({ plan: 'lapsed' }).querySelector('h2')?.textContent).toBe(
      'Cómo volver a Premium',
    )
  })
})

describe('PlanCard con donaciones', () => {
  it.each(['free', 'lapsed'] as const)(
    '%s: van tras el plan, sin «muy pronto» y con el botón a /premium como secundario',
    (plan) => {
      const host = screen(<PlanCard plan={plan} devices={2} support={<div id="support" />} />)
      expect(host.textContent).not.toContain('muy pronto')
      expect(host.textContent).not.toContain('Volver a Premium')
      expect(host.querySelector('.mb-btn--primary')).toBeNull()
      expect(host.querySelector('#support')?.previousElementSibling?.matches('.mb-plan')).toBe(true)
      expect(hrefs(host)).toEqual(['/premium'])
    },
  )
})

describe('/premium con donaciones', () => {
  const page = (props: Partial<ComponentProps<typeof PremiumPage>> = {}) =>
    screen(<PremiumPage discordUrl="https://discord.test" freeDevices={2} donations {...props} />)

  it('dice cómo se consigue en lugar de «Muy pronto»', () => {
    const host = page()
    expect(host.textContent).not.toMatch(/muy pronto|Próximamente/i)
    const card = host.querySelector('.pr__soon')
    expect(card?.querySelector('h2')?.textContent).toBe('Cómo tener Premium')
    expect(card?.textContent).toContain('30 días desde 4 euros')
    // Los importes y su tiempo, los mismos que da el servidor.
    const tiers = card!.textContent!.matchAll(/(\d+ (?:días|meses)) desde (\d+)/g)
    expect([...tiers].map(([, time, euros]) => [`${euros} €`, time])).toEqual(
      supportTiers.map(({ amount, time }) => [amount, time]),
    )
    expect(hrefs(card!)).toEqual(['/cuenta/suscripcion'])
    expect(host.textContent).toContain('¿Premium se renueva solo?')
    expect(host.textContent).not.toContain('¿Cuándo abre Premium?')
  })

  it('con el regalo de Navidad, las tres tarjetas llevan a cómo seguir', () => {
    const host = page({ giftEnds: new Date('2026-12-31') })
    const cards = [...host.querySelectorAll('.pr__soon')]
    expect(cards).toHaveLength(3)
    for (const card of cards) expect(hrefs(card)).toContain('/cuenta/suscripcion')
    expect(host.textContent).not.toMatch(/muy pronto|el día que Premium abra/i)
  })
})
