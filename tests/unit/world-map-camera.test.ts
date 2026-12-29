import { describe, expect, it } from 'vitest'

import { flight, flightMs, glide, GLIDE_CSS, place, type View } from '@/lib/world-map/camera'

const WORLD: View = [5000, 4832, 14000]
const ASTRUB: View = [6830, 3930, 1900]

describe('la cámara del mapa del mundo', () => {
  it('sale de donde está y llega justo a donde va', () => {
    const trip = flight(WORLD, ASTRUB)
    trip.at(0).forEach((value, i) => expect(value).toBeCloseTo(WORLD[i]!, 3))
    trip.at(1).forEach((value, i) => expect(value).toBeCloseTo(ASTRUB[i]!, 3))
  })

  it('entre dos sitios lejanos se aleja a mitad de camino', () => {
    const [, , width] = flight([1700, 2000, 1500], [8800, 5400, 1500]).at(0.5)
    expect(width).toBeGreaterThan(3000)
  })

  it('en el mismo sitio solo se acerca', () => {
    const trip = flight([5000, 5000, 8000], [5000, 5000, 2000])
    expect(trip.at(0.5)[0]).toBe(5000)
    expect(trip.at(0.5)[2]).toBeCloseTo(4000, 3)
    expect(trip.at(1)[2]).toBeCloseTo(2000, 3)
  })

  it('no viaja de un sitio a él mismo', () => {
    expect(flight(ASTRUB, ASTRUB).length).toBe(0)
  })

  it('tarda según lo lejos que va, sin ser un parpadeo ni una espera', () => {
    expect(flightMs(0.1)).toBe(480)
    expect(flightMs(1.5)).toBe(840)
    expect(flightMs(9)).toBe(1100)
  })

  it('la curva es la misma en el lienzo y en el CSS', () => {
    expect(GLIDE_CSS).toBe('cubic-bezier(0.4, 0, 0.1, 1)')
    expect([glide(0), glide(1), glide(-1), glide(2)]).toEqual([0, 1, 0, 1])
    // Sale enseguida y frena largo.
    expect(glide(0.5)).toBeGreaterThan(0.75)
    const steps = Array.from({ length: 21 }, (_, i) => glide(i / 20))
    expect(steps.every((value, i) => !i || value >= steps[i - 1]!)).toBe(true)
  })

  it('sabe en qué píxel cae un punto del mapa', () => {
    expect(place([1000, 1000, 500], { width: 1000, height: 600 }, [1100, 1050])).toEqual([700, 400])
  })
})
