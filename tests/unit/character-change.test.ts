// @vitest-environment happy-dom
import { beforeEach, expect, it, vi } from 'vitest'

import {
  CHARACTER_KEY,
  onCharacterChange,
  writeCharacters,
  type Characters,
} from '@/lib/checklists/progress/character'

// SA-44: el cambio de personaje avisa como el progreso, con su propio evento en esta pestaña y con el
// `storage` del navegador en las demás.

const lin = { id: 'lin', name: 'Lin', server: null, head: null, readOnly: false }
const kiwi = { ...lin, id: 'kiwi', name: 'Kiwi' }
const active = (id: string): Characters => ({ v: 1, active: id, list: [lin, kiwi] })

beforeEach(() => localStorage.clear())

it('avisa en esta pestaña una vez por cambio, sin inventar un `storage`', () => {
  const heard = vi.fn()
  const storage = vi.fn()
  const stop = onCharacterChange(heard)
  window.addEventListener('storage', storage)
  writeCharacters(localStorage, active('lin'))
  writeCharacters(localStorage, active('lin'))
  writeCharacters(localStorage, active('kiwi'))
  writeCharacters(localStorage, null)
  expect(heard).toHaveBeenCalledTimes(3)
  expect(storage).not.toHaveBeenCalled()
  stop()
  window.removeEventListener('storage', storage)
  writeCharacters(localStorage, active('lin'))
  expect(heard).toHaveBeenCalledTimes(3)
})

it('avisa de otra pestaña, de un borrado entero y de la vuelta con atrás', () => {
  const heard = vi.fn()
  const stop = onCharacterChange(heard)
  const key = (name: string | null) =>
    window.dispatchEvent(new StorageEvent('storage', { key: name }))
  const shown = (persisted: boolean) =>
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }))
  key('otra')
  shown(false)
  expect(heard).not.toHaveBeenCalled()
  key(CHARACTER_KEY)
  key(null)
  shown(true)
  expect(heard).toHaveBeenCalledTimes(3)
  stop()
  key(CHARACTER_KEY)
  shown(true)
  expect(heard).toHaveBeenCalledTimes(3)
})
