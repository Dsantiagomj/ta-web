// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { PlanTag, PremiumLock } from '@/components/members/premium/PremiumLock'

// El candado de Premium (DESIGN.md, Premium lock): una frase con candado que nombra lo
// bloqueado y lleva a /premium. Nunca solo color: siempre la frase y el enlace.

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

describe('PremiumLock', () => {
  it('en línea: la frase con su candado y «Ver Premium» enlazando a /premium', () => {
    act(() => root.render(<PremiumLock>Sin límite de dispositivos con Premium.</PremiumLock>))

    const lock = host.querySelector('.mb-lock')!
    expect(lock.textContent).toContain('Sin límite de dispositivos con Premium.')
    expect(lock.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    const link = lock.querySelector('a')!
    expect(link.getAttribute('href')).toBe('/premium')
    expect(link.textContent).toBe('Ver Premium')
    expect(lock.classList.contains('mb-lock--slot')).toBe(false)
  })

  it('como hueco: tarjeta discontinua con la frase y el botón secundario', () => {
    act(() =>
      root.render(
        <PremiumLock variant="slot">Tener más de un personaje es de Premium.</PremiumLock>,
      ),
    )

    const slot = host.querySelector('.mb-lock--slot')!
    expect(slot.textContent).toContain('Tener más de un personaje es de Premium.')
    const link = slot.querySelector('a.mb-btn.mb-btn--secondary')!
    expect(link.getAttribute('href')).toBe('/premium')
    expect(link.textContent).toBe('Ver Premium')
  })
})

describe('PlanTag', () => {
  it('dice el plan con palabras: «Cuenta gratis», «Premium» o «Premium terminado»', () => {
    act(() =>
      root.render(
        <>
          <PlanTag plan="free" />
          <PlanTag plan="premium" />
          <PlanTag plan="lapsed" />
        </>,
      ),
    )

    const tags = [...host.querySelectorAll('.mb-tag')]
    expect(tags.map((t) => t.textContent)).toEqual([
      'Cuenta gratis',
      'Premium',
      'Premium terminado',
    ])
    expect(tags[1]!.classList.contains('mb-tag--premium')).toBe(true)
    expect(tags[0]!.classList.contains('mb-tag--line')).toBe(true)
    expect(tags[2]!.classList.contains('mb-tag--line')).toBe(true)
  })
})
