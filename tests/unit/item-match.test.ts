import { describe, expect, it } from 'vitest'

import { sameItem, singularForms } from '@/lib/game-data/item-match'

const item = (dofusId: number, name: string, typeId?: number) => ({ dofusId, name, typeId })

describe('sameItem', () => {
  it('un solo objeto es ese', () => {
    expect(sameItem([item(8102, 'Varita pitusa')])).toEqual(item(8102, 'Varita pitusa'))
  })

  it('el mismo objeto repetido no es duda: vale el de ID más bajo', () => {
    expect(sameItem([item(502, 'Llave', 84), item(501, 'Llave', 84)])?.dofusId).toBe(501)
  })

  it('con dos objetos distintos no adivina, ni por el nombre ni por el tipo', () => {
    expect(sameItem([item(8102, 'Varita pitusa'), item(19001, 'Varita Pitusa')])).toBeNull()
    expect(sameItem([item(601, 'Capa', 17), item(602, 'Capa', 16)])).toBeNull()
    expect(sameItem([])).toBeNull()
  })
})

describe('singularForms', () => {
  it('quita la «s» o la «es» final de una palabra sola', () => {
    expect(singularForms('Bananaranjas')).toEqual(['Bananaranja'])
    expect(singularForms('Pepitas')).toEqual(['Pepita'])
    expect(singularForms('Flores')).toEqual(['Flore', 'Flor'])
  })

  it('en un nombre de varias palabras, el sustantivo del principio, la última palabra o ambos', () => {
    expect(singularForms('Orejas de buldogro')).toEqual(['Oreja de buldogro'])
    expect(singularForms('Alas rojas')).toEqual(['Ala rojas', 'Alas roja', 'Ala roja'])
  })

  it('sin plural no hay nada que probar', () => {
    expect(singularForms('Varita pitusa')).toEqual([])
    expect(singularForms('Gas')).toEqual([])
  })
})
