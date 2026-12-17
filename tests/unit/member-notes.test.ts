import { describe, expect, it } from 'vitest'

import {
  GUIDE_NOTE_KEY,
  MAX_NOTES_PER_PROFILE,
  NOTE_MAX,
  isStepKey,
  parseNoteText,
} from '@/lib/members/notes'

// Las reglas puras de las notas de los pasos (PREM-12): sin base de datos.
describe('parseNoteText', () => {
  it('quita los espacios a los lados', () => {
    expect(parseNoteText('  hola  ')).toBe('hola')
  })

  it('un texto vacío o de solo espacios es borrar: devuelve la cadena vacía', () => {
    expect(parseNoteText('')).toBe('')
    expect(parseNoteText(' \n\t ')).toBe('')
  })

  it('no es texto: null', () => {
    expect(parseNoteText(undefined)).toBeNull()
    expect(parseNoteText(5)).toBeNull()
    expect(parseNoteText(null)).toBeNull()
  })

  it('admite hasta 500 caracteres Unicode y rechaza el 501', () => {
    expect(NOTE_MAX).toBe(500)
    expect(parseNoteText('a'.repeat(500))).toBe('a'.repeat(500))
    expect(parseNoteText('a'.repeat(501))).toBeNull()
  })

  it('cuenta puntos de código, no unidades UTF-16 (un emoji es 1)', () => {
    const ok = '😀'.repeat(500)
    expect(ok.length).toBe(1000)
    expect(parseNoteText(ok)).toBe(ok)
    expect(parseNoteText('😀'.repeat(501))).toBeNull()
    expect(parseNoteText('a'.repeat(499) + '😀')).not.toBeNull()
    expect(parseNoteText('a'.repeat(500) + '😀')).toBeNull()
  })

  it('permite el salto de línea y rechaza los demás controles', () => {
    expect(parseNoteText('uno\ndos')).toBe('uno\ndos')
    expect(parseNoteText('uno\u0000dos')).toBeNull()
    expect(parseNoteText('uno\tdos')).toBeNull()
    expect(parseNoteText('uno\rdos')).toBeNull()
    expect(parseNoteText('uno\u007fdos')).toBeNull()
  })

  it('rechaza controles bidireccionales y separadores de línea o párrafo', () => {
    expect(parseNoteText('a‮b')).toBeNull()
    expect(parseNoteText('a⁦b')).toBeNull()
    expect(parseNoteText('a b')).toBeNull()
    expect(parseNoteText('a b')).toBeNull()
  })
})

describe('isStepKey', () => {
  it('vale la clave reservada de la nota de toda la guía', () => {
    expect(GUIDE_NOTE_KEY).toBe('guia')
    expect(isStepKey('guia')).toBe(true)
  })

  it('vale un id de bloque de Payload: 24 hexadecimales en minúscula', () => {
    expect(isStepKey('6740a1b2c3d4e5f6a7b8c9d0')).toBe(true)
  })

  it('rechaza lo demás: posiciones, mayúsculas, otra longitud, espacios', () => {
    for (const bad of [
      'paso-3',
      '3',
      '',
      'GUIA',
      '6740A1B2C3D4E5F6A7B8C9D0',
      '6740a1b2c3d4e5f6a7b8c9d',
      '6740a1b2c3d4e5f6a7b8c9d00',
      ' 6740a1b2c3d4e5f6a7b8c9d0',
      '6740a1b2c3d4e5f6a7b8c9d0\n',
    ]) {
      expect(isStepKey(bad)).toBe(false)
    }
    expect(isStepKey(24)).toBe(false)
    expect(isStepKey(undefined)).toBe(false)
  })
})

describe('tope por personaje', () => {
  it('son 5000 notas', () => {
    expect(MAX_NOTES_PER_PROFILE).toBe(5000)
  })
})
