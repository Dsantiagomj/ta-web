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

  it('encuentra el nombre más largo dentro de una frase', () => {
    expect(links.within('Toma de conciencia en curso')).toEqual({
      title: 'Toma de conciencia',
      href: '/toma-de-conciencia',
    })
    expect(links.within('Logro: Andaduras felinas')?.href).toBe('/andaduras-felinas')
    expect(links.within('Haber empezado Allá en la montaña')?.href).toBe('/alla-en-la-montana')
  })

  it('dentro de una frase no enlaza nombres de una palabra ni trozos de palabra', () => {
    expect(links.within('Nordalía en curso')).toBeUndefined()
    expect(links.within('Retoma de conciencias')).toBeUndefined()
  })

  it('no se enlaza a sí misma', () => {
    expect(links.exact('Toma de conciencia', { except: '/toma-de-conciencia' })).toBeUndefined()
    expect(
      links.within('Toma de conciencia en curso', { except: '/toma-de-conciencia' }),
    ).toBeUndefined()
  })

  it('dice qué es la página de un enlace: misión, logro u otra', () => {
    expect(links.kindOf('/barnabe-en-el-espacio')).toBe('quest')
    expect(links.kindOf('/andaduras-felinas')).toBe('achievement')
    expect(links.kindOf('/checklist-silvestre')).toBe('page')
    expect(links.kindOf('/no-existe')).toBeUndefined()
  })
})
