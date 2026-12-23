import { describe, expect, it } from 'vitest'

import { parseProfileName } from '@/lib/members/profiles'

// PROG-9: el nombre del personaje lleva algo visible y ningún control bidireccional.
describe('parseProfileName', () => {
  it.each([
    ['Ayla', 'Ayla'],
    ['  Ayla la Sram ', 'Ayla la Sram'],
    ['ñ'.repeat(39) + '🙂', 'ñ'.repeat(39) + '🙂'],
  ])('acepta %j', (input, expected) => {
    expect(parseProfileName(input)).toBe(expected)
  })

  it.each([
    ['vacío', ''],
    ['solo espacios', '   '],
    ['solo espacio de ancho cero', '​'],
    ['solo uniones de ancho cero', '‍‍'],
    ['solo caracteres invisibles y espacios', ' ​ ⁠﻿ '],
    ['solo un relleno que se ve en blanco', '\u3164'],
    ['solo braille vacío', '\u2800'],
    ['con anulación bidireccional', 'abc‮def'],
    ['con incrustación bidireccional', '‪abc'],
    ['con aislamiento bidireccional', 'abc⁦def⁩'],
    ['con control', 'Ayla\u0000'],
    ['de 41 caracteres', 'a'.repeat(41)],
    ['que no es texto', 7],
  ])('rechaza un nombre %s', (_label, input) => {
    expect(parseProfileName(input)).toBeNull()
  })

  it('un nombre visible con un invisible dentro se acepta', () => {
    expect(parseProfileName('Ay‍la')).toBe('Ay‍la')
  })
})
