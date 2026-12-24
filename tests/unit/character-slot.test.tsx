// @vitest-environment happy-dom
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { startMetalogrosProgress } from '@/components/achievement/metalogros-progress'
import { MetalogrosIndex } from '@/components/achievement/MetalogrosIndex'
import { startCharacterUi } from '@/components/checklist/character-ui'
import type { IndexView } from '@/lib/achievements/metalogros'
import { writeCharacters, type Character } from '@/lib/checklists/progress/character'

// Lo que pinta «Progreso de» se descarga aparte (character-chip.ts) y puede llegar mucho después
// que la página. Su sitio (`.ck-who`) no espera: está en cuanto se sabe que hay dos personajes. Lo
// que se mira antes de un `await` es lo que ve quien tiene el selector a medio bajar. El botón del
// grupo, que va en ese sitio, en character-slot-group.test.ts.

const person = (id: string, name: string): Character => ({
  id,
  name,
  server: null,
  head: null,
  readOnly: false,
})
const LIN = person('lin', 'Lin')
const KIWI = person('kiwi', 'Kiwi')
const characters = (...list: Character[]) =>
  writeCharacters(localStorage, { v: 1, active: 'lin', list })

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)
const slot = () => $('.ck-who')
const chip = () => $('.ck-chip')

let stop: (() => void) | undefined

beforeEach(() => localStorage.clear())
afterEach(() => {
  stop?.()
  stop = undefined
  document.body.innerHTML = ''
})

describe('la cabecera', () => {
  function start() {
    document.body.innerHTML = '<div class="ck-head"><div><h1>Checklist</h1></div></div>'
    const ui = startCharacterUi({ onUnhandled() {} })
    stop = () => ui.destroy()
    return ui
  }

  it('con dos personajes, el sitio está antes que el selector, que entra en él', async () => {
    characters(LIN, KIWI)
    start()
    const reserved = slot()
    expect(reserved).not.toBeNull()
    expect(chip()).toBeNull()

    await vi.waitFor(() => expect(chip()?.textContent).toContain('Lin'))
    expect(slot()).toBe(reserved)
    expect(document.querySelectorAll('.ck-who')).toHaveLength(1)
  })

  it('si deja de hacer falta antes de llegar, el sitio se va y el selector no sale', async () => {
    characters(LIN, KIWI)
    const ui = start()
    characters(LIN)
    ui.refresh()
    expect(slot()).toBeNull()

    await new Promise((done) => setTimeout(done, 20))
    expect(chip()).toBeNull()
    // Y vuelve entero si otra vez son dos.
    characters(LIN, KIWI)
    ui.refresh()
    await vi.waitFor(() => expect(chip()?.textContent).toContain('Lin'))
  })

  it('al salir de la página antes de que llegue, no deja nada', () => {
    characters(LIN, KIWI)
    const ui = start()
    ui.destroy()
    expect(slot()).toBeNull()
  })
})

describe('los metalogros', () => {
  const view: IndexView = { stats: '', sections: [], search: { z: [], a: [], q: [] } }
  function start() {
    document.body.innerHTML = renderToStaticMarkup(<MetalogrosIndex view={view} />)
    stop = startMetalogrosProgress($('.mt-who')!, () => {})
  }
  const solo = () => $('.mt-who')!.hasAttribute('data-solo')

  it('con dos personajes no es de uno solo y el hueco está antes que el selector', async () => {
    characters(LIN, KIWI)
    start()
    expect(chip()).toBeNull()
    expect(solo()).toBe(false)
    expect($('.mt-who__pick > .ck-who')).not.toBeNull()

    await vi.waitFor(() => expect(chip()).not.toBeNull())
    expect(solo()).toBe(false)
  })

  it('con uno, o sin ninguno, es de uno solo y no se reserva nada', () => {
    characters(LIN)
    start()
    expect(solo()).toBe(true)
    expect(slot()).toBeNull()
    stop!()
    localStorage.clear()
    start()
    expect(solo()).toBe(true)
  })

  it('al pasar de uno a dos, y de dos a uno, cambia en el momento', () => {
    characters(LIN)
    start()
    characters(LIN, KIWI)
    window.dispatchEvent(new StorageEvent('storage', { key: 'ta-web:character' }))
    expect(solo()).toBe(false)
    expect(slot()).not.toBeNull()
    characters(LIN)
    window.dispatchEvent(new StorageEvent('storage', { key: 'ta-web:character' }))
    expect(solo()).toBe(true)
    expect(slot()).toBeNull()
  })
})
