// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { classPick } from '@/components/achievement/metalogros-class'
import type { Character } from '@/lib/checklists/progress/character'

import { achievement, indexMarkup, zone } from './metalogros-fixture'

// La misión de clase de Astrub (docs/agents/design/achievements-dofus.md, Class quest), sobre el marcado
// real del servidor, y la del personaje con el que se juega.

const classes = [
  { slug: 'feca', name: 'Feca', title: 'Visita de inspección', href: '/visita-de-inspeccion' },
  { slug: 'xelor', name: 'Xelor', title: 'Tarot, cuéntamelo', href: '/tarot-cuentamelo' },
]
const playing = (name: string, head: string | null): Character => ({
  id: name,
  name,
  server: null,
  head,
  readOnly: false,
})
const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const inputs = () => [...document.querySelectorAll<HTMLInputElement>('.wm-class input')]
const chosen = () => inputs().find(({ checked }) => checked)?.value
const lead = () => $('.wm-class > p').textContent
const face = (at: number) => inputs()[at]!.parentElement!.querySelector('img')!.getAttribute('src')
const choose = (at: number) => {
  inputs()[at]!.checked = true
  inputs()[at]!.dispatchEvent(new Event('change', { bubbles: true }))
}

beforeEach(() => {
  document.body.innerHTML = indexMarkup([
    zone('Astrub', [achievement('Un ciudadano modelo')], { classes }),
    zone('Frigost', [achievement('Otro')]),
  ])
})
afterEach(() => void (document.body.innerHTML = ''))

describe('la misión de clase', () => {
  it('va antes de los logros, sin ninguna elegida, y cada clase lleva a la suya', () => {
    const box = $('#astrub .wm-class')
    expect(box.nextElementSibling!.className).toBe('wm-goals')
    expect(box.querySelector('h3')!.textContent).toBe('Misión de clase')
    expect(lead()).toBe('Cada clase tiene la suya. Toca la tuya.')
    expect(chosen()).toBeUndefined()
    expect(inputs().map((input) => input.getAttribute('aria-label'))).toEqual(['Feca', 'Xelor'])
    const own = inputs()[1]!.parentElement!.nextElementSibling!
    expect(own.textContent).toBe('Tarot, cuéntameloXelorVer la misión')
    expect(own.querySelector('a')!.getAttribute('href')).toBe('/tarot-cuentamelo')
    expect($('#frigost').querySelector('.wm-class')).toBeNull()
    expect(classPick($('#frigost'))).toBeNull()
  })

  it('sale la del personaje, con su cara; tocar otra no se deshace al repintar', () => {
    const pick = classPick($('#astrub'))!
    const lin = playing('Lin', '/img/game/cabezas/xelor-mujer.webp')
    pick.paint(lin)
    expect(chosen()).toBe('xelor')
    expect(lead()).toBe('Cada clase tiene la suya. Esta es la de Lin.')
    expect(face(1)).toBe('/img/game/cabezas/xelor-mujer.webp')

    choose(0)
    pick.paint(lin)
    expect(chosen()).toBe('feca')
    expect(lead()).toBe('Cada clase tiene la suya. Toca la tuya.')
    pick.stop()
  })

  it('al cambiar de personaje, la del nuevo; sin clase, ninguna', () => {
    const pick = classPick($('#astrub'))!
    pick.paint(playing('Lin', '/img/game/cabezas/xelor-mujer.webp'))
    pick.paint(playing('Kiwi', '/img/game/cabezas/feca-hombre.webp'))
    expect(chosen()).toBe('feca')
    expect(lead()).toBe('Cada clase tiene la suya. Esta es la de Kiwi.')
    expect(face(1)).toBe('/img/game/cabezas/xelor-hombre.webp')

    pick.paint(playing('Nadie', null))
    expect(chosen()).toBeUndefined()
    expect(lead()).toBe('Cada clase tiene la suya. Toca la tuya.')
    pick.paint(null)
    expect(chosen()).toBeUndefined()
    pick.stop()
  })
})
