// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import * as cityMemory from '@/components/achievement/page/city-memory'
import { PageEnhancements } from '@/components/game/PageEnhancements'
import { METALOGROS_CITY_KEY } from '@/lib/browser-storage/metalogros-keys'

// La ciudad elegida en Metalogros, en la página de un logro de alineamiento (city-memory.ts), que baja
// PageEnhancements.

let root: Root
const show = async (saved?: string) => {
  sessionStorage.clear()
  if (saved) sessionStorage.setItem(METALOGROS_CITY_KEY, saved)
  document.body.innerHTML = `<div data-cities>
    <label data-city="bonta"><input type="radio" name="via" value="0" checked></label>
    <label data-city="brakmar"><input type="radio" name="via" value="1"></label>
  </div><div id="app"></div>`
  root = createRoot(document.getElementById('app')!)
  const remember = vi.spyOn(cityMemory, 'rememberCity')
  await act(async () => root.render(<PageEnhancements />))
  await vi.waitFor(() => expect(remember).toHaveBeenCalled())
  remember.mockRestore()
}
const chosen = () =>
  [...document.querySelectorAll<HTMLInputElement>('[data-cities] input')].find(
    ({ checked }) => checked,
  )!.value

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
afterEach(async () => {
  await act(async () => root.unmount())
  document.body.innerHTML = ''
})

it('sale con la ciudad que se eligió en esta visita', async () => {
  await show('brakmar')
  expect(chosen()).toBe('1')
})

it('sin elegir, o con algo que no es una ciudad, se queda con la primera', async () => {
  await show()
  expect(chosen()).toBe('0')
  await act(async () => root.unmount())
  await show('sufokia')
  expect(chosen()).toBe('0')
})
