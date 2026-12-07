import { describe, expect, it, vi } from 'vitest'

// La caché de la ruta guarda JSON: dofus-data no necesita Payload ni Next para volver a juntar
// los mapas.
vi.mock('@payload-config', () => ({ default: {} }))
vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }))
vi.mock('payload', () => ({ getPayload: vi.fn() }))

import { hydrateDofus } from '@/app/(frontend)/[slug]/dofus-data'

describe('hydrateDofus: los objetos de las Recompensas', () => {
  const stored = {
    guide: { id: 1, name: 'Domakuro', slug: 'domakuro', state: 'published' },
    achievements: [],
    questGuides: [],
    guideByQuest: [],
    givers: [],
    list: [],
    dungeonBosses: [],
    noteItems: [['Domakuro', { id: 7, name: 'Domakuro' }]],
  }

  it('S6: noteItems sobrevive al paso por JSON de unstable_cache y vuelve a ser un Map', () => {
    const restored = JSON.parse(JSON.stringify(stored))
    const data = hydrateDofus(restored, false)
    expect(data.noteItems).toBeInstanceOf(Map)
    expect(data.noteItems?.get('Domakuro')).toEqual({ id: 7, name: 'Domakuro' })
  })

  it('una entrada guardada antes de noteItems da un Map vacío', () => {
    const { noteItems: _omit, ...old } = stored
    expect(hydrateDofus(JSON.parse(JSON.stringify(old)), false).noteItems).toEqual(new Map())
  })
})
