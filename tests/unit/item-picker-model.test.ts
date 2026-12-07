import { describe, expect, it } from 'vitest'

import {
  itemDetail,
  itemPickerComponents,
  itemSearchUrl,
  itemImportUrl,
} from '@/lib/admin/item-picker'

describe('lo que enseña el selector de objetos', () => {
  it('dice el nivel y de qué se trata, solo lo que hay', () => {
    expect(itemDetail({ level: 60, type: 'Piel' })).toBe('Nivel 60 · Piel')
    expect(itemDetail({ level: 60, type: null })).toBe('Nivel 60')
    expect(itemDetail({ level: null, type: 'Piel' })).toBe('Piel')
    expect(itemDetail({ level: null, type: null })).toBe('')
  })

  it('busca y trae por los endpoints del servidor, con el texto escapado', () => {
    expect(itemSearchUrl('http://localhost:3000/api', 'piel de rojiva')).toBe(
      'http://localhost:3000/api/dofusdb-items/search?q=piel+de+rojiva',
    )
    expect(itemSearchUrl('/api', 'a&b=c')).toBe('/api/dofusdb-items/search?q=a%26b%3Dc')
    expect(itemImportUrl('/api')).toBe('/api/dofusdb-items/import')
  })

  it('el botón de los campos de objeto es un solo componente del panel', () => {
    expect(itemPickerComponents).toEqual({
      afterInput: ['/components/admin/item-picker/ItemPickButton#ItemPickButton'],
    })
  })
})
