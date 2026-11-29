import { describe, expect, it } from 'vitest'

import { lostLetterFix, lostLetterForm, slugAliases } from '@/lib/redirects/lost-letters'

// Squarespace borraba la «ñ» de los slugs en vez de cambiarla por «n» (doña → doa), y la
// importación conservó esos slugs. lostLetterFix encuentra la palabra del título que perdió
// la letra y devuelve el slug corregido; lostLetterForm hace el camino inverso.

describe('lostLetterFix', () => {
  it('devuelve el slug con la «ñ» como «n» cuando Squarespace la borró', () => {
    expect(lostLetterFix('la-camarera-doa-claudia', 'La camarera doña Claudia')).toEqual({
      slug: 'la-camarera-dona-claudia',
      letters: ['ñ'],
    })
  })

  it('arregla también un slug que Torre eligió con un prefijo distinto del título', () => {
    expect(lostLetterFix('metalogro-montaa-de-los-koalaks', 'Montaña de los Koalaks')).toEqual({
      slug: 'metalogro-montana-de-los-koalaks',
      letters: ['ñ'],
    })
  })

  it('mira la «ü» y la «ç»', () => {
    expect(lostLetterFix('la-pinguino-feliz', 'La pingüino feliz')).toBeNull()
    expect(lostLetterFix('el-pingino', 'El pingüino')).toEqual({
      slug: 'el-pinguino',
      letters: ['ü'],
    })
    expect(lostLetterFix('el-garon', 'El garçon')).toEqual({ slug: 'el-garcon', letters: ['ç'] })
  })

  it('deja un slug que ya está bien', () => {
    expect(lostLetterFix('la-camarera-dona-claudia', 'La camarera doña Claudia')).toBeNull()
  })

  it('deja un slug elegido a mano que no tiene la palabra que perdió la letra', () => {
    expect(lostLetterFix('camarera-claudia', 'La camarera doña Claudia')).toBeNull()
    expect(lostLetterFix('montana-koalak', 'Montaña de los Koalaks')).toBeNull()
  })

  it('no confunde una palabra sin letra perdida con otra del título', () => {
    // «pea» no viene de ninguna palabra con «ñ» de este título.
    expect(lostLetterFix('la-pea-de-astrub', 'La pena de Astrub')).toBeNull()
  })

  it('arregla varias palabras del mismo slug', () => {
    expect(lostLetterFix('el-ao-del-nio', 'El año del niño')).toEqual({
      slug: 'el-ano-del-nino',
      letters: ['ñ'],
    })
  })

  it('no toca otras tildes, que Squarespace sí convertía', () => {
    expect(lostLetterFix('archipielago-de-las-escamas', 'Archipiélago de las Escamas')).toBeNull()
  })

  it('sin título no hay nada que comparar', () => {
    expect(lostLetterFix('montaa', '')).toBeNull()
    expect(lostLetterFix('montaa', null)).toBeNull()
  })
})

describe('lostLetterForm', () => {
  it('es el slug como lo dejaba Squarespace', () => {
    expect(lostLetterForm('montana-de-los-koalaks', 'Montaña de los Koalaks')).toBe(
      'montaa-de-los-koalaks',
    )
  })

  it('es null si ninguna palabra del slug perdía letra', () => {
    expect(lostLetterForm('astrub', 'Astrub')).toBeNull()
    expect(lostLetterForm('koalaks', 'Montaña de los Koalaks')).toBeNull()
  })
})

describe('slugAliases', () => {
  it('da la otra forma del slug, la vieja o la corregida', () => {
    expect(slugAliases('montaa-de-los-koalaks', 'Montaña de los Koalaks')).toEqual([
      'montana-de-los-koalaks',
    ])
    expect(slugAliases('montana-de-los-koalaks', 'Montaña de los Koalaks')).toEqual([
      'montaa-de-los-koalaks',
    ])
  })

  it('está vacío si el nombre no tiene letras que Squarespace borrase', () => {
    expect(slugAliases('astrub', 'Astrub')).toEqual([])
  })
})
