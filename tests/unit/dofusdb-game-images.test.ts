import { describe, expect, it } from 'vitest'

import { gameImageKey, oldGameImageKey } from '@/lib/dofusdb/game-images'

// Los iconos de objetos y logros y las imágenes de monstruos (DESIGN.md, Imagery): se importan
// una vez a Media con una clave por imagen.

describe('gameImageKey', () => {
  it('una clave por imagen: varios objetos con el mismo icono comparten el archivo', () => {
    expect(gameImageKey('item', 47037)).toBe('dofusdude-item-image:47037')
    expect(gameImageKey('monster', 241)).toBe('dofusdude-monster-image:241')
    expect(gameImageKey('achievement', 203)).toBe('dofusdude-achievement-image:203')
  })

  it('la de las que vinieron de DofusDB no cambia: así están guardadas', () => {
    expect(oldGameImageKey('item', 47037)).toBe('dofusdb-item-image:47037')
  })
})
