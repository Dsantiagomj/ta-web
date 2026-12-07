import { describe, expect, it } from 'vitest'

import { isDungeonNoteIn, livePicks, needKey, noteKey } from '@/lib/guides/need-notes'

describe('needKey ignora la puntuación', () => {
  it('«Tejido de rata kekomepoko-» es «Tejido de rata kekomepoko»', () => {
    expect(needKey('Tejido de rata kekomepoko-')).toBe(needKey('Tejido de rata kekomepoko'))
    expect(needKey('Tejido de rata kekomepoko-')).toBe('tejido de rata kekomepoko')
  })

  it("la comilla tipográfica y la recta son lo mismo: «N’yalg» es «n'yalg»", () => {
    expect(needKey('Tentáculo de N’yalg')).toBe(needKey("Tentáculo de n'yalg"))
  })

  it('los dos puntos y los espacios de más tampoco cuentan', () => {
    expect(needKey('  Ojo   de  arpilla: ')).toBe('ojo de arpilla')
  })

  it('sigue sin mirar mayúsculas ni tildes', () => {
    expect(needKey('PÍXEL de Fraktal')).toBe(needKey('pixel de fraktal'))
  })

  it('los números cuentan: «Kama 2» no es «Kama 3»', () => {
    expect(needKey('Kama 2')).not.toBe(needKey('Kama 3'))
  })
})

describe('los demás usos de la clave siguen casando', () => {
  it('noteKey: sin cantidad ni punto final, y con la puntuación doblada', () => {
    expect(noteKey('1 x Mazmorra Malefíscof.')).toBe('mazmorra malefiscof')
    expect(noteKey('2 × Mazmorra  Malefíscof')).toBe(noteKey('1 x mazmorra malefiscof.'))
  })

  it('isDungeonNoteIn: la nota elegida a mano casa con su línea de Notas, con o sin cantidad', () => {
    const notes = '1 x Mazmorra Kumijo.\nMazmorra Dragon Pig\n1 x Combate (solo).'
    expect(isDungeonNoteIn('mazmorra kumijo', notes)).toBe(true)
    expect(isDungeonNoteIn('Mazmorra Dragon Pig', notes)).toBe(true)
    expect(isDungeonNoteIn('Combate (solo)', notes)).toBe(false)
    expect(isDungeonNoteIn('Mazmorra Otra', notes)).toBe(false)
  })

  it('livePicks: las elecciones cuya nota sigue en Notas son live y las demás stale', () => {
    const picks = [{ note: 'Mazmorra Kumijo' }, { note: 'Mazmorra Borrada' }, { note: null }]
    const { live, stale } = livePicks(picks, '1 x Mazmorra Kumijo.')
    expect(live).toEqual([{ note: 'Mazmorra Kumijo' }])
    expect(stale).toEqual([{ note: 'Mazmorra Borrada' }, { note: null }])
  })
})
