import { describe, expect, it } from 'vitest'

import { lostRowsError } from '@/lib/game-data/lost-rows'

// Un refresco solo crea y actualiza. Si los datos nuevos no traen mucho de lo que ya hay
// guardado, están a medias o con otros ID, y no se guarda nada de ellos.
describe('lostRowsError', () => {
  it('deja pasar lo que ya no sale en el juego si es poco', () => {
    expect(lostRowsError('items', 1000, 0)).toBeNull()
    expect(lostRowsError('items', 1000, 20)).toBeNull()
    expect(lostRowsError('items', 0, 0)).toBeNull()
  })

  it('para si falta más de un 2 %, y dice cuánto y de qué', () => {
    expect(lostRowsError('items', 1000, 21)).toBe('objetos: faltan 21 de 1000')
  })

  it('en una colección pequeña deja faltar hasta 5', () => {
    expect(lostRowsError('dungeons', 20, 5)).toBeNull()
    expect(lostRowsError('dungeons', 20, 6)).toBe('mazmorras: faltan 6 de 20')
  })

  it('lo que ya faltaba no cuenta: lo retirado del juego no se acumula hasta parar', () => {
    expect(lostRowsError('dungeons', 20, 6, 4)).toBeNull()
    expect(lostRowsError('dungeons', 20, 10, 4)).toBe('mazmorras: faltan 10 de 20')
  })
})
