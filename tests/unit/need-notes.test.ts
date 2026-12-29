import { describe, expect, it } from 'vitest'

import {
  isDungeonNoteIn,
  needKey,
  needNote,
  noteItemNames,
  noteKey,
  noteLines,
} from '@/lib/guides/need-notes'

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
})

const JURAMENTO =
  'No es requisito para empezar la misión, pero DURANTE la misión te pedirá haber completado las siguientes misiones:\n' +
  'Un viaje inesperado\nLa prueba del fuego\nEl último eco\n' +
  '200 x Pepita.\n1 x Combate (solo).'

describe('noteLines: qué líneas van dentro de un bloque', () => {
  const inside = (notes: string) => noteLines(notes).map((line) => line.inBlock)

  it('una línea sin cantidad acabada en «:» abre un bloque hasta la primera con cantidad', () => {
    expect(inside(JURAMENTO)).toEqual([true, true, true, true, false, false])
  })

  it('una línea con cantidad cierra el bloque y las siguientes ya no están dentro', () => {
    expect(
      inside('Para estar seguros, ten preparado esto:\n3 x Ojo de arpilla.\nHechizo.'),
    ).toEqual([true, false, false])
  })

  it('«Salir de prisión…»: la cantidad cierra el bloque, aunque sea un combate', () => {
    const notes =
      'Salir de prisión, necesitas uno de estos 3:\n32 000 Kamas.\n1 x Combate realizable en grupo.\n35 x Patata.'
    expect(inside(notes)).toEqual([true, true, false, false])
  })

  it('un «:» posterior a la cantidad abre otro bloque', () => {
    expect(inside('Ten esto:\nA\n2 x B.\nY esto otro:\nC\n3 x D.')).toEqual([
      true,
      true,
      false,
      true,
      true,
      false,
    ])
  })

  it('una receta con cantidad sigue hasta el final, como antes', () => {
    const notes =
      '50 x Arroz.\n1 x Varita ósea (o la receta):\n2 x Ámbar gris.\nHechizo.\n3 x Pepita.'
    expect(inside(notes)).toEqual([false, true, true, true, true])
  })

  it('sin bloque, ninguna línea está dentro; las líneas en blanco se saltan', () => {
    expect(inside('\n1 x Arroz.\n\n  Hechizo.  \n')).toEqual([false, false])
    expect(noteLines(null)).toEqual([])
  })

  it('cada línea lleva su nota, tal como la lee needNote', () => {
    expect(noteLines('1 x Combate (solo).')[0]).toMatchObject({
      note: { quantity: 1, label: 'Combate (solo)', combat: true },
    })
  })
})

describe('noteItemNames con bloques sin cantidad', () => {
  it('lo de después de la primera cantidad vuelve a ser objeto; lo del bloque, no', () => {
    expect(noteItemNames(JURAMENTO)).toEqual(['Pepita'])
  })

  it('una receta con cantidad sigue sin dar nombres después', () => {
    expect(noteItemNames('50 x Arroz.\n1 x Varita ósea (o la receta):\n2 x Ámbar gris.')).toEqual([
      'Arroz',
    ])
  })
})

describe('la cantidad se lee con «x», «×» o «X»', () => {
  it.each(['1 x Polvos mágicos', '1 × Polvos mágicos', '1 X Polvos mágicos', '1X Polvos mágicos.'])(
    '«%s»',
    (line) => {
      expect(needNote(line)).toEqual({ quantity: 1, label: 'Polvos mágicos', combat: false })
      expect(noteItemNames(line)).toEqual(['Polvos mágicos'])
    },
  )

  it('una X que es parte del nombre no es la cantidad', () => {
    expect(needNote('Xelor nivel 200')).toEqual({ label: 'Xelor nivel 200', combat: false })
    expect(needNote('2 Xelores')).toEqual({ label: '2 Xelores', combat: false })
  })
})

describe('un combate se reconoce por «Combate» o por «Lucha»', () => {
  it.each([
    ['2 × Luchas realizables en grupo.', 2, 'Luchas realizables en grupo'],
    ['1 x Lucha de oleadas realizable en grupo.', 1, 'Lucha de oleadas realizable en grupo'],
    ['1 x lucha contra un black wabbit cualquiera.', 1, 'lucha contra un black wabbit cualquiera'],
    ['1 x Combate (solo).', 1, 'Combate (solo)'],
  ])('«%s» es un combate', (line, quantity, label) => {
    expect(needNote(line)).toEqual({ quantity, label, combat: true })
  })

  it('una línea que solo menciona una lucha no lo es', () => {
    expect(needNote('3 x Srams (si pierdes la lucha, la misión sigue).').combat).toBe(false)
    expect(needNote('1 x Luchador de papel').combat).toBe(false)
  })
})
