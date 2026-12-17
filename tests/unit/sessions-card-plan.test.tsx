// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { SessionsCard } from '@/components/members/privacidad/SessionsCard'

// Privacidad > Sesiones abiertas: la frase de cada plan y, sin Premium, el candado en línea.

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

const sessions = [
  {
    id: 's1',
    device: 'Chrome en macOS',
    kind: 'desktop' as const,
    lastActive: 'hoy',
    current: true,
  },
]
const render = (plan: 'free' | 'premium' | 'lapsed', limit = 2) =>
  act(() => root.render(<SessionsCard sessions={sessions} plan={plan} limit={limit} />))

const FREE_LEAD =
  'Con la cuenta gratis puedes tener la sesión abierta en 2 dispositivos a la vez. Si entras en otro, cerramos la del más antiguo.'

describe('SessionsCard según el plan', () => {
  it.each(['free', 'lapsed'] as const)(
    '%s: la frase del límite y el candado antes del pie',
    (plan) => {
      render(plan)
      expect(host.textContent).toContain(FREE_LEAD)
      const lock = host.querySelector('.mb-lock')
      expect(lock?.textContent).toContain('Sin límite de dispositivos con Premium.')
      expect(lock?.querySelector('a')?.getAttribute('href')).toBe('/premium')
      const foot = host.querySelector('.mb-actions')
      expect(lock && foot && lock.compareDocumentPosition(foot)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    },
  )

  it('el límite sale de la configuración', () => {
    render('free', 1)
    expect(host.textContent).toContain('sesión abierta en 1 dispositivo a la vez')
  })

  it('premium: la frase de todos los dispositivos y ningún candado', () => {
    render('premium')
    expect(host.textContent).toContain(
      'Con Premium puedes tener la sesión abierta en todos tus dispositivos.',
    )
    expect(host.querySelector('.mb-lock')).toBeNull()
  })
})
