// @vitest-environment happy-dom
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import PremiumRoute from '@/app/(frontend)/premium/[[...ruta]]/page'
import { PremiumPage } from '@/components/premium/PremiumPage'
import { applyPremium } from '@/components/theme-picker/picker-ui'
import { GIFT_ENDS, giftStrings } from '@/lib/members/gift'
import type { Me } from '@/lib/site/me'
import { resolveSiteSettings } from '@/lib/site-copy/resolve'

vi.mock('@/app/(frontend)/site-data', () => ({
  loadSiteSettings: async () => resolveSiteSettings(null),
}))

// /premium mientras dura el regalo de Navidad. El HTML es el mismo para todos (ISR): lleva las tres
// tarjetas y el CSS enseña una según <html> (data-premium y data-member, que pone la cabecera con
// /api/me) y según el reloj del navegador, porque la copia guardada puede ser de antes del fin.

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const css = readFileSync(
  path.resolve(__dirname, '../../src/components/premium/premium-page.css'),
  'utf8',
)
const html = document.documentElement
const DAY = 24 * 60 * 60 * 1000

let host: HTMLDivElement
let root: Root

function open(giftEnds?: Date) {
  act(() =>
    root.render(
      <PremiumPage discordUrl="https://discord.gg/x" freeDevices={2} giftEnds={giftEnds} />,
    ),
  )
  // El reloj se mira en cuanto se monta la página.
  act(() => vi.advanceTimersByTime(0))
}
const titles = () =>
  [...host.querySelectorAll<HTMLElement>('.pr__soon')]
    .filter((card) => getComputedStyle(card).display !== 'none')
    .map((card) => card.querySelector('h2')?.textContent)
const card = (title: string) =>
  [...host.querySelectorAll('.pr__soon')].find(
    (el) => el.querySelector('h2')?.textContent === title,
  )
const links = (el?: Element) =>
  [...(el?.querySelectorAll('a') ?? [])].map((a) => a.getAttribute('href'))

const SIGNED_OUT = 'Crea tu cuenta y estrena Premium'
const PREMIUM = 'Tu cuenta ya tiene Premium'
const SOON = 'Muy pronto'

beforeEach(() => {
  vi.useFakeTimers({ now: GIFT_ENDS.getTime() - 7 * DAY })
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  document.head.innerHTML = ''
  html.removeAttribute('data-premium')
  html.removeAttribute('data-member')
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('quién mira, con el regalo abierto', () => {
  it('sin sesión: el regalo, «Crear cuenta» primero, «Entrar» y el Discord al final', () => {
    open(GIFT_ENDS)
    expect(titles()).toEqual([SIGNED_OUT])
    const gift = card(SIGNED_OUT)
    expect(gift?.textContent).toContain(`${giftStrings.label} ${giftStrings.premium}`)
    // Se vuelve aquí, donde la tarjeta dice entonces que la cuenta ya tiene Premium.
    expect(links(gift)).toEqual([
      '/entrar/registro?next=%2Fpremium',
      '/entrar?next=%2Fpremium',
      'https://discord.gg/x',
    ])
    const [create] = gift!.querySelectorAll('a')
    expect(create?.textContent).toBe('Crear cuenta')
    expect(gift!.querySelectorAll('.pr__btn')).toHaveLength(1)
    expect(create?.classList.contains('pr__btn')).toBe(true)
  })

  it('con Premium: ya lo tiene y hasta cuándo, sin pedirle que cree una cuenta', () => {
    applyPremium({ signedIn: true, premium: true } as Me)
    open(GIFT_ENDS)
    expect(titles()).toEqual([PREMIUM])
    expect(card(PREMIUM)?.textContent).toContain('hasta el 31 de diciembre')
    expect(links(card(PREMIUM))).toEqual(['https://discord.gg/x'])
  })

  it('con sesión y sin Premium (se le retiró): lo de siempre, sin prometerle nada', () => {
    applyPremium({ signedIn: true, premium: false } as Me)
    open(GIFT_ENDS)
    expect(titles()).toEqual([SOON])
    expect(card(SOON)?.textContent).not.toContain(giftStrings.label)
  })

  it('al cerrar la sesión vuelve la de crear la cuenta', () => {
    applyPremium({ signedIn: true, premium: true } as Me)
    applyPremium({ signedIn: false })
    open(GIFT_ENDS)
    expect(titles()).toEqual([SIGNED_OUT])
  })
})

describe('el fin del regalo', () => {
  it('una copia guardada de antes del fin ya no lo cuenta', () => {
    vi.setSystemTime(GIFT_ENDS)
    open(GIFT_ENDS)
    expect(titles()).toEqual([SOON])
  })

  it('ni a quien tiene Premium', () => {
    applyPremium({ signedIn: true, premium: true } as Me)
    vi.setSystemTime(GIFT_ENDS)
    open(GIFT_ENDS)
    expect(titles()).toEqual([SOON])
  })

  it('con la página abierta, cambia sola en ese instante', () => {
    open(GIFT_ENDS)
    act(() => vi.advanceTimersByTime(7 * DAY - 1))
    expect(titles()).toEqual([SIGNED_OUT])
    act(() => vi.advanceTimersByTime(1))
    expect(titles()).toEqual([SOON])
  })

  it('sin regalo, solo está la tarjeta de siempre', () => {
    open()
    expect(host.querySelectorAll('.pr__soon')).toHaveLength(1)
    expect(titles()).toEqual([SOON])
    expect(host.textContent).not.toMatch(/Navidad|Crear cuenta/)
  })
})

describe('la ruta', () => {
  const render = async () =>
    renderToStaticMarkup(await PremiumRoute({ params: Promise.resolve({}) }))

  it.each([
    ['antes del fin', -1, 'on', true],
    ['en el instante del fin', 0, 'on', false],
    ['con la beta cerrada, donde no se puede crear cuenta', -1, 'beta', false],
    ['sin cuentas', -1, 'off', false],
  ])('%s', async (_, offset, mode, gift) => {
    vi.stubEnv('MEMBERS_ENABLED', mode === 'off' ? '' : '1')
    vi.stubEnv('MEMBERS_BETA', mode === 'beta' ? '1' : '')
    vi.stubEnv('MEMBERS_BETA_EMAILS', '')
    vi.stubEnv('MEMBERS_GIFT_DISABLED', '')
    vi.setSystemTime(GIFT_ENDS.getTime() + offset)
    const page = await render()
    expect(page).toContain(SOON)
    expect(page.includes('/entrar/registro')).toBe(gift)
  })

  it('MEMBERS_GIFT_DISABLED=1 lo quita antes', async () => {
    vi.stubEnv('MEMBERS_ENABLED', '1')
    vi.stubEnv('MEMBERS_BETA', '')
    vi.stubEnv('MEMBERS_BETA_EMAILS', '')
    vi.stubEnv('MEMBERS_GIFT_DISABLED', '1')
    expect(await render()).not.toContain('/entrar/registro')
  })
})
