import type { ArrayField, Field, TabsField } from 'payload'
import { describe, expect, it } from 'vitest'

import { AchievementPages } from '@/collections/AchievementPages'

function find(fields: Field[], name: string): Field | undefined {
  for (const field of fields) {
    if ('name' in field && field.name === name) return field
    if (field.type === 'tabs') {
      for (const tab of (field as TabsField).tabs) {
        const inner = find(tab.fields, name)
        if (inner) return inner
      }
    }
  }
  return undefined
}

describe('el editor de las misiones de un logro', () => {
  it('«Misiones» y «Vías» siguen siendo campos guardados, con el editor de la ruta', () => {
    const quests = find(AchievementPages.fields, 'quests') as ArrayField
    const paths = find(AchievementPages.fields, 'paths') as ArrayField
    expect(quests.admin?.components?.Field).toBe(
      '/components/admin/achievement-route/QuestRoute#QuestRoute',
    )
    expect(paths.admin?.components?.Field).toBe(
      '/components/admin/achievement-route/HiddenField#HiddenField',
    )
    // La validación de las vías y el máximo de cuatro siguen en el campo.
    expect(paths.maxRows).toBe(4)
    expect(typeof paths.validate).toBe('function')
    expect(quests.fields.map((field) => 'name' in field && field.name)).toEqual(['name', 'quests'])
  })
})
