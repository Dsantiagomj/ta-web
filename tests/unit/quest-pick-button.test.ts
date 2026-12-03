import { describe, expect, it, vi } from 'vitest'

// «Crear guía» de un logro abre la guía nueva con ?quest=<id>: solo vale un id entero positivo.
vi.mock('@payloadcms/ui', () => ({}))
vi.mock('next/navigation', () => ({}))
vi.mock('@/components/admin/quest-picker/QuestPicker', () => ({ QuestPicker: () => null }))

const { questFromSearch } = await import('@/components/quest-guide-admin/QuestPickButton')

describe('questFromSearch', () => {
  it('lee el id de la misión de la dirección', () => {
    expect(questFromSearch('9')).toBe(9)
  })

  it('sin parámetro, o con algo que no es un id, no elige nada', () => {
    for (const value of [null, '', '0', '-3', '2.5', 'abc'])
      expect(questFromSearch(value)).toBeNull()
  })
})
