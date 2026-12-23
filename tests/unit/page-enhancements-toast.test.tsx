// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { PageEnhancements } from '@/components/game/PageEnhancements'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

it('una guía deja preparada la región de estado del aviso «Copiado», y copiar la usa', async () => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn(async () => {}) },
    configurable: true,
  })
  document.body.innerHTML = '<button data-copy="/travel 1,2">1,2</button><div id="isla"></div>'
  const root = createRoot(document.querySelector('#isla')!)
  await act(async () => root.render(<PageEnhancements />))
  const region = document.querySelector('.toast[role="status"]')!
  expect(region.textContent).toBe('')

  document.querySelector<HTMLElement>('[data-copy]')!.click()
  await vi.waitFor(() => expect(region.textContent).toBe('Copiado: /travel 1,2'))
  await act(async () => root.unmount())
})
