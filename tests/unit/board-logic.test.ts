import { describe, expect, expectTypeOf, it } from 'vitest'

import { buttonText } from '@/components/board/button-text'
import {
  imageSrc,
  leftText,
  authorText,
  personText,
  placeText,
  spotsText,
  targetText,
} from '@/components/board/logic'
import type {
  BoardPerson,
  BoardPost,
  PlaceLink,
  PlaceSummary,
  PlaceView,
} from '@/components/board/types'
import type * as places from '@/lib/board/places'
import type * as store from '@/lib/board/store'
import type { Target } from '@/lib/board/rules'

// La lógica del tablero en el navegador (C1; DESIGN.md, Notice board).

const NOW = Date.parse('2026-12-23T12:00:00Z')
const HOUR = 60 * 60_000
const inMs = (ms: number) => new Date(NOW + ms).toISOString()

const step: PlaceLink = {
  kind: 'step',
  checklist: 'Nebuloso',
  step: 9,
  name: 'El rey y yo',
  href: '/checklist-nebuloso#paso-9',
}
const guide: PlaceLink = { kind: 'guide', name: 'El barbero de Anutropía', href: '/el-barbero' }

describe('lo que dice el botón', () => {
  const place = (over: Partial<PlaceSummary> = {}) => ({
    count: 0,
    mine: false,
    unread: false,
    ...over,
  })
  it.each([
    [undefined, 'Buscar gente'],
    [place(), 'Buscar gente'],
    [place({ count: 1 }), 'Alguien busca gente'],
    [place({ count: 3 }), '3 buscan gente'],
    [place({ count: 3, mine: true }), 'Tu anuncio'],
    [place({ count: 1, mine: true, unread: true }), 'Te respondieron'],
    // Una conversación de un anuncio que ya no está a la vista.
    [place({ unread: true }), 'Te respondieron'],
  ])('%o es «%s»', (summary, text) => {
    expect(buttonText(summary)).toBe(text)
  })
})

describe('un anuncio', () => {
  it.each([
    ['open', 3, 'Faltan 3'],
    ['open', 1, 'Falta 1'],
    ['open', 0, 'Completo'],
    ['full', 2, 'Completo'],
    ['expired', 2, 'Caducó'],
  ] as const)('%s con %d plazas: «%s»', (state, missing, text) => {
    expect(spotsText({ state, missing })).toBe(text)
  })

  it.each([
    [71 * HOUR, 'Caduca en 3 días'],
    [26 * HOUR, 'Caduca en 1 día'],
    [23.5 * HOUR, 'Caduca en 23 h'],
    [HOUR / 2, 'Caduca en menos de 1 hora'],
    // Caducó con la lista ya abierta: el servidor lo dirá al pedirla otra vez.
    [-HOUR, null],
  ])('a %d ms de caducar: %s', (left, text) => {
    expect(leftText({ state: 'open', expiresAt: inMs(left) }, NOW)).toBe(text)
  })

  it('completo o caducado no dice cuánto le queda', () => {
    expect(leftText({ state: 'full', expiresAt: inMs(HOUR) }, NOW)).toBeNull()
    expect(leftText({ state: 'expired', expiresAt: inMs(HOUR) }, NOW)).toBeNull()
  })
})

describe('las líneas de quién y de qué', () => {
  const person: BoardPerson = { id: '1', name: 'Kiwi', breed: 'Pandawa', head: null, level: 200 }

  it('la clase y el nivel, y sin ellos nada de más', () => {
    expect(personText(person)).toBe('Pandawa · Niv. 200')
    expect(personText({ ...person, level: null })).toBe('Pandawa')
    expect(personText({ ...person, breed: null, level: null })).toBe('')
    expect(authorText({ ...person, name: 'Lin' })).toBe('Lin, Pandawa 200')
    expect(authorText({ ...person, name: 'Lin', breed: null, level: null })).toBe('Lin')
  })

  it('lo que se busca nombra el paso que lo pide antes que la guía', () => {
    const target = { kind: 'dungeon', ref: '104', name: 'Rey Nidas', level: 200 } as const
    expect(targetText({ ...target, places: [guide, step] })).toBe('Mazmorra · Nebuloso, paso 9')
    expect(targetText({ ...target, places: [guide] })).toBe('Mazmorra · El barbero de Anutropía')
    expect(targetText({ ...target, places: [] })).toBe('Mazmorra')
    expect(placeText(step)).toBe('Nebuloso, paso 9')
  })

  it('del jefe baja el archivo que basta, no el más grande', () => {
    const image = {
      src: '/a-800.webp',
      width: 800,
      height: 800,
      srcSet: [
        { src: '/a-96.webp', width: 96 },
        { src: '/a-200.webp', width: 200 },
        { src: '/a-800.webp', width: 800 },
      ],
    }
    expect(imageSrc(image, 76)).toBe('/a-200.webp')
    expect(imageSrc({ ...image, srcSet: undefined }, 76)).toBe('/a-800.webp')
  })
})

it('la forma repetida en el navegador es la que manda el servidor', () => {
  type ServerPost = Omit<store.PostCard, 'target'> & { target: Target & places.TargetInfo }
  expectTypeOf<ServerPost>().toExtend<BoardPost>()
  expectTypeOf<places.PlaceView>().toExtend<PlaceView>()
  expectTypeOf<store.PlaceSummary>().toEqualTypeOf<PlaceSummary>()
  expectTypeOf<store.BoardPerson>().toEqualTypeOf<BoardPerson>()
})
