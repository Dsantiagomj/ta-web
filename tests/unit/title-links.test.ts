import { describe, expect, it } from 'vitest'

import type { SearchIndex } from '@/lib/search/guide-index'
import { titleKey, titleLinks } from '@/lib/site/title-links'

const index: SearchIndex = {
  guides: [
    ['Barnabé en el espacio', 'barnabe-en-el-espacio', null, 50],
    ['Toma de conciencia', 'toma-de-conciencia', null, 100],
    ['Nordalía', 'nordalia', null, 150],
    ['Allá en la montaña…', 'alla-en-la-montana', null, 60],
    ['Dofus Esmeralda', 'guia-mision-dofus-esmeralda', null, 100],
  ],
  achievements: [['Andaduras felinas', 'andaduras-felinas', 'Krosmoz', 4]],
  metalogros: [['Amakna', 'amakna', '3 logros']],
  content: [
    ['dofus', 'Dofus Esmeralda', '/dofus-esmeralda', null],
    ['checklist', 'Checklist Silvestre', '/checklist-silvestre', null],
    ['checklist', 'Checklist en preparación', 'https://www.torrentearcano.com/vieja', null],
  ],
}

describe('titleKey', () => {
  it('ignora acentos, mayúsculas, comillas y puntuación', () => {
    expect(titleKey('«Allá en la montaña…»')).toBe('alla en la montana')
    expect(titleKey('Cripta’Onita.')).toBe('cripta onita')
  })
})

describe('titleLinks', () => {
  const links = titleLinks(index)

  it('enlaza un nombre exacto de una guía, un logro o una página', () => {
    expect(links.exact('Barnabé en el espacio')).toEqual({
      title: 'Barnabé en el espacio',
      href: '/barnabe-en-el-espacio',
    })
    expect(links.exact('barnabe en el espacio.')?.href).toBe('/barnabe-en-el-espacio')
    expect(links.exact('Andaduras felinas')?.href).toBe('/andaduras-felinas')
    expect(links.exact('Checklist Silvestre')?.href).toBe('/checklist-silvestre')
    expect(links.exact('Nordalía')?.href).toBe('/nordalia')
  })

  it('no enlaza metalogros, páginas fuera del sitio ni lo que no existe', () => {
    expect(links.exact('Amakna')).toBeUndefined()
    expect(links.exact('Checklist en preparación')).toBeUndefined()
    expect(links.exact('Nivel mínimo 50')).toBeUndefined()
    expect(links.exact('')).toBeUndefined()
  })

  it('con el mismo nombre, la guía de misión gana', () => {
    expect(links.exact('Dofus Esmeralda')?.href).toBe('/guia-mision-dofus-esmeralda')
  })

  it('no se enlaza a sí misma', () => {
    expect(links.exact('Toma de conciencia', { except: '/toma-de-conciencia' })).toBeUndefined()
  })

  it('dice qué es la página de un enlace: misión, logro u otra', () => {
    expect(links.kindOf('/barnabe-en-el-espacio')).toBe('quest')
    expect(links.kindOf('/andaduras-felinas')).toBe('achievement')
    expect(links.kindOf('/checklist-silvestre')).toBe('page')
    expect(links.kindOf('/no-existe')).toBeUndefined()
  })
})

describe('titleLinks.find: los títulos publicados dentro de un texto', () => {
  const links = titleLinks({
    guides: [
      ['Nordalía', 'nordalia', null, 10],
      ['¡Kapla!', 'kapla', null, 10],
      ['¡Superviviente!', 'superviviente', null, 10],
      ['Los tótems de Maimane', 'los-totems-de-maimane', null, 10],
      ['Muy frugal, sí señor', 'muy-frugal-si-senor', null, 10],
      ['Tranquilidad', 'tranquilidad', null, 10],
      ['Toma de conciencia', 'toma-de-conciencia', null, 10],
    ],
    achievements: [['Angorafobia', 'angorafobia', 'Krosmoz', 4]],
    content: [['dofus', 'Dofus moteado', '/dofus-moteado', null]],
  } as SearchIndex)
  const found = (text: string, options = {}) =>
    links.find(text, options).map((match) => [text.slice(match.start, match.end), match.href])

  it('devuelve cada título con su posición y el texto original', () => {
    expect(found('Terminar la misión Los tótems de Maimane para continuar')).toEqual([
      ['Los tótems de Maimane', '/los-totems-de-maimane'],
    ])
    expect(found('Tener el DOFUS moteado.')).toEqual([['DOFUS moteado', '/dofus-moteado']])
    // Acentos, comillas y puntuación no cuentan al comparar; el texto del enlace es el original.
    expect(found('50 000 kamas o haber hecho la misión Muy frugal, sí señor')).toEqual([
      ['Muy frugal, sí señor', '/muy-frugal-si-senor'],
    ])
    expect(found('haber hecho Muy frugal si senor')).toEqual([
      ['Muy frugal si senor', '/muy-frugal-si-senor'],
    ])
  })

  it('un título de una palabra solo con singles y si el resto de palabras es de marco', () => {
    expect(found('Nordalía en curso', { singles: true })).toEqual([['Nordalía', '/nordalia']])
    expect(found('Logro: Angorafobia', { singles: true })).toEqual([
      ['Angorafobia', '/angorafobia'],
    ])
    expect(found('Nordalía en curso')).toEqual([])
    expect(found('Tranquilidad absoluta en el bosque', { singles: true })).toEqual([])
  })

  it('varios títulos en una fila, de izquierda a derecha', () => {
    expect(found('¡Kapla! o ¡Superviviente! completada', { singles: true })).toEqual([
      ['Kapla', '/kapla'],
      ['Superviviente', '/superviviente'],
    ])
  })

  it('no parte palabras ni se solapa: gana el título más largo', () => {
    expect(found('Retoma de conciencias')).toEqual([])
    expect(found('Toma de conciencia en curso')).toEqual([
      ['Toma de conciencia', '/toma-de-conciencia'],
    ])
  })

  it('no enlaza la página propia', () => {
    expect(found('Nordalía en curso', { singles: true, except: '/nordalia' })).toEqual([])
    expect(found('Terminar Los tótems de Maimane', { except: '/los-totems-de-maimane' })).toEqual(
      [],
    )
  })

  it('inline parte el texto en trozos con enlace solo en los títulos', () => {
    expect(links.inline('Nordalía en curso', { singles: true })).toEqual([
      { text: 'Nordalía', href: '/nordalia' },
      { text: ' en curso' },
    ])
    expect(links.inline('Nivel 50')).toBeUndefined()
  })
})
