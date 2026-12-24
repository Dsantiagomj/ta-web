// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { RESUME_KEY } from '@/lib/browser-storage/keys'
import type { Characters } from '@/lib/checklists/progress/character'
import type { Me } from '@/lib/site/me'

// PREM-8: lo que se marca antes de que llegue la isla de Premium, que solo baja cuando la cuenta
// responde, también cuenta para «Seguir donde ibas».

const list = ['lin', 'kiwi'].map((id) => ({
  id,
  name: id,
  server: null,
  head: null,
  readOnly: false,
}))
const characters = (active: string): Characters => ({ v: 1, active, list })
const entry = { kind: 'checklist', path: '/otra', title: 'Otra', total: 3, step: 'Paso' }
const stored = () => localStorage.getItem(RESUME_KEY)
const tick = (n: number) =>
  document
    .querySelector(`[data-step-check="${n}"]`)!
    .dispatchEvent(new Event('change', { bubbles: true }))

/** Una carga de página: cada módulo empieza de cero, y la isla de Premium aún no llegó. */
async function load() {
  vi.resetModules()
  const { followSteps } = await import('@/components/checklist/resume-step')
  const { startResume } = await import('@/components/game/resume-island')
  const { writeCharacters } = await import('@/lib/checklists/progress/character')
  const { readResume } = await import('@/lib/resume/record')
  const { applyPremium } = await import('@/components/theme-picker/picker-ui')
  stop = followSteps()
  return {
    startResume,
    /** Lo que contesta /api/me; `null` si falló, y entonces la cabecera no llama a nada. */
    reply: (me: { signedIn: boolean; premium?: boolean } | null) => me && applyPremium(me as Me),
    note: (active: string) => writeCharacters(localStorage, characters(active)),
    step: (id: string | null) => readResume(localStorage, id)?.n,
    path: (id: string) => readResume(localStorage, id)?.path,
  }
}
let stop = () => {}

beforeEach(() => {
  localStorage.clear()
  history.replaceState(null, '', '/checklist-nebuloso')
  document.body.innerHTML = `<main><h1>Nebuloso</h1>${[1, 2, 3]
    .map(
      (n) =>
        `<div class="ck-row" data-n="${n}"><input type="checkbox" data-step-check="${n}"><b class="ck-row__t">Paso ${n}</b></div>`,
    )
    .join('')}</main>`
})

afterEach(() => {
  stop()
  document.documentElement.removeAttribute('data-premium')
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
  vi.useRealTimers()
})

describe('lo que se marca antes de que llegue la isla', () => {
  it('con Premium en la visita anterior se guarda al momento: aguanta irse a otra página', async () => {
    const page = await load()
    page.note('lin')
    document.documentElement.setAttribute('data-premium', '')
    tick(2)
    expect(page.step('lin')).toBe(2)
  })

  it('sin saber aún que hay Premium espera sin escribir, y se guarda al llegar la isla', async () => {
    const page = await load()
    page.note('lin')
    tick(2)
    tick(3)
    expect(stored()).toBeNull()
    // Con la navegación del cliente ya está en otra página.
    history.replaceState(null, '', '/')
    document.body.innerHTML = ''
    page.startResume()
    expect(page.step('lin')).toBe(3)
    expect(page.path('lin')).toBe('/checklist-nebuloso')
  })

  it('quien no tiene Premium no deja nada escrito', async () => {
    const page = await load()
    tick(1)
    page.note('lin')
    tick(2)
    expect(stored()).toBeNull()
  })

  it('sin sesión no escribe nada aunque quede la pista de Premium de quien salió', async () => {
    await load()
    document.documentElement.setAttribute('data-premium', '')
    tick(2)
    expect(stored()).toBeNull()
  })

  it('lo que esperaba no pisa lo que otra pestaña apuntó después', async () => {
    const page = await load()
    page.note('lin')
    tick(2)
    const by = { lin: { ...entry, n: 3, at: Date.now() + 1000 } }
    localStorage.setItem(RESUME_KEY, JSON.stringify({ v: 1, by }))
    page.startResume()
    expect(page.step('lin')).toBe(3)
    // Lo siguiente que se toca sí, diga lo que diga el reloj.
    tick(1)
    expect(page.step('lin')).toBe(1)
  })

  it('si el personaje se sabe después que la isla, lo marcado es suyo', async () => {
    const page = await load()
    tick(2)
    page.startResume()
    page.note('lin')
    expect(page.step('lin')).toBe(2)
    // Y no pasa al siguiente.
    page.note('kiwi')
    expect(page.step('kiwi')).toBeUndefined()
  })

  it('es del personaje que había al marcar', async () => {
    const page = await load()
    page.note('lin')
    tick(2)
    page.note('kiwi')
    page.startResume()
    expect(page.step('lin')).toBe(2)
    expect(page.step('kiwi')).toBeUndefined()
  })
})

describe('cuando la cuenta responde', () => {
  const premium = () => document.documentElement.setAttribute('data-premium', '')

  it.each([
    ['ya no hay Premium', { signedIn: true, premium: false }],
    ['no hay sesión', { signedIn: false }],
  ])('si dice que %s, borra lo apuntado y no apunta nada más', async (_, me) => {
    const page = await load()
    page.note('lin')
    premium()
    tick(2)
    expect(page.step('lin')).toBe(2)
    page.reply(me)
    expect(stored()).toBeNull()
    tick(3)
    expect(stored()).toBeNull()
  })

  it('lo que esperaba también se borra: tener Premium después no lo trae', async () => {
    const page = await load()
    page.note('lin')
    tick(2)
    page.reply({ signedIn: true, premium: false })
    page.startResume()
    expect(stored()).toBeNull()
  })

  it('si el Premium se vence con la página abierta, deja de apuntar', async () => {
    const page = await load()
    page.note('lin')
    page.reply({ signedIn: true, premium: true })
    page.startResume()
    tick(2)
    page.reply({ signedIn: true, premium: false })
    tick(3)
    expect(stored()).toBeNull()
  })

  it('con Premium, o si la respuesta falla, lo apuntado sigue', async () => {
    const page = await load()
    page.note('lin')
    premium()
    tick(2)
    page.reply(null)
    page.reply({} as { signedIn: boolean })
    expect(page.step('lin')).toBe(2)
    page.reply({ signedIn: true, premium: true })
    expect(page.step('lin')).toBe(2)
  })
})

it('una guía por la que ya se movió antes de llegar la isla también se apunta', async () => {
  document.body.innerHTML =
    '<main><h1>Guía</h1><ol><li class="qstep"><p>Uno</p></li><li class="qstep"><p>Dos</p></li></ol></main>'
  const page = await load()
  page.note('lin')
  Object.defineProperty(window, 'scrollY', { value: 400, configurable: true })
  vi.useFakeTimers()
  page.startResume()
  vi.advanceTimersByTime(1000)
  expect(page.step('lin')).toBe(2)
})
