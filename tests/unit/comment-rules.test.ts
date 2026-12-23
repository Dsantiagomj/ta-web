import { describe, expect, it } from 'vitest'

import {
  COMMENT_MAX_CHARS,
  EDIT_WINDOW_MS,
  canEdit,
  isReportReason,
  parseCommentBody,
  parseGuideId,
} from '@/lib/comments/rules'

// S20.5: «1000 caracteres, solo texto (sin enlaces activos ni imágenes)». El texto se guarda tal
// cual lo escribió el miembro, sin HTML que interpretar: la isla lo pinta como texto.
describe('parseCommentBody', () => {
  it('acepta texto y quita los espacios de los extremos', () => {
    expect(parseCommentBody('  Llevad pan.  ')).toBe('Llevad pan.')
  })

  it('guarda los saltos de línea y junta más de una línea en blanco en una', () => {
    expect(parseCommentBody('Uno\r\nDos\n\n\n\nTres')).toBe('Uno\nDos\n\nTres')
  })

  it('el HTML se queda como texto: no se quita ni se interpreta', () => {
    expect(parseCommentBody('<b>hola</b> <img src=x>')).toBe('<b>hola</b> <img src=x>')
  })

  it('quita los caracteres de control y los que invierten la dirección del texto', () => {
    const rlo = String.fromCodePoint(0x202e)
    const lri = String.fromCodePoint(0x2066)
    expect(parseCommentBody(`a\u0000b${rlo}c${lri}d\u0007`)).toBe('abcd')
  })

  it('rechaza lo vacío, lo que no es texto y lo que solo tiene espacios', () => {
    expect(parseCommentBody('')).toBeNull()
    expect(parseCommentBody('   \n  ')).toBeNull()
    expect(parseCommentBody(42)).toBeNull()
    expect(parseCommentBody(null)).toBeNull()
  })

  it('rechaza lo que solo tiene caracteres invisibles, y deja los que unen un emoji', () => {
    expect(parseCommentBody('\u200b\u2060\ufeff')).toBeNull()
    for (const blank of ['\u3164', '\u115f', '\u2800', '\u034f', '\ufe0f']) {
      expect(parseCommentBody(blank), blank.codePointAt(0)!.toString(16)).toBeNull()
    }
    expect(parseCommentBody('👩\u200d🚀')).toBe('👩\u200d🚀')
  })

  it('cuenta caracteres, no bytes: 1000 emojis caben, 1001 no', () => {
    expect(COMMENT_MAX_CHARS).toBe(1000)
    expect(parseCommentBody('💰'.repeat(1000))).toBe('💰'.repeat(1000))
    expect(parseCommentBody('a'.repeat(1001))).toBeNull()
  })
})

describe('parseGuideId', () => {
  it('acepta un entero positivo como número o como texto', () => {
    expect(parseGuideId(12)).toBe(12)
    expect(parseGuideId('12')).toBe(12)
  })

  it('rechaza el resto', () => {
    for (const bad of [0, -1, 1.5, '12a', '', null, undefined, '1e3', 2 ** 31]) {
      expect(parseGuideId(bad)).toBeNull()
    }
  })
})

// S20.4: «cada uno edita su comentario durante 15 minutos».
describe('canEdit', () => {
  const created = new Date('2026-12-12T10:00:00Z')

  it('dentro de los 15 minutos, sí; al cumplirlos, no', () => {
    expect(EDIT_WINDOW_MS).toBe(15 * 60_000)
    expect(canEdit(created, created.getTime() + EDIT_WINDOW_MS - 1)).toBe(true)
    expect(canEdit(created, created.getTime() + EDIT_WINDOW_MS)).toBe(false)
  })
})

describe('isReportReason', () => {
  it('solo los tres motivos del diálogo', () => {
    expect(['spam', 'offensive', 'other'].every(isReportReason)).toBe(true)
    expect(isReportReason('ofensivo')).toBe(false)
    expect(isReportReason(undefined)).toBe(false)
  })
})
