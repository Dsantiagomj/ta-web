import { describe, expect, it } from 'vitest'

import { IndexTexts } from '@/globals/IndexTexts'
import { copyField } from '@/globals/site-copy-fields'

import { layoutFields } from './helpers/fields'

// Cada texto de «Portada e índices» dice si la web enseña el de siempre o el de Torre
// (odd/tasks/panel-escritura.md, S9).

type WithDescription = {
  admin?: {
    description?: unknown
    components?: { Description?: { path: string; clientProps: Record<string, unknown> } }
  }
}

describe('copyField', () => {
  it('lleva el estado del texto bajo el campo, con el texto por defecto y su ayuda', () => {
    const field = copyField('title', 'Título', 'Explora', {
      description: 'El grande.',
    }) as WithDescription
    expect(field.admin?.components?.Description).toEqual({
      path: '/components/page-admin/CopyDefaultDescription#CopyDefaultDescription',
      clientProps: { help: 'El grande.', defaultText: 'Explora' },
    })
    expect(field.admin?.description).toBeUndefined()
  })

  it('sin ayuda propia, solo el estado; y sigue guardando el texto de siempre', () => {
    const field = copyField('title', 'Título', 'Explora') as WithDescription & {
      defaultValue: string
    }
    expect(field.defaultValue).toBe('Explora')
    expect(field.admin?.components?.Description?.clientProps).toEqual({ defaultText: 'Explora' })
  })
})

describe('Portada e índices', () => {
  const home = IndexTexts.fields[0]
  const homeTab =
    home && home.type === 'tabs'
      ? home.tabs.find((t) => 'name' in t && t.name === 'home')
      : undefined

  it('cada grupo de la portada dice dónde sale', () => {
    const groups = layoutFields(homeTab!.fields).filter(
      (f) => f.type === 'group',
    ) as (WithDescription & { name: string })[]
    expect(groups.map((g) => g.name)).toEqual(['areas', 'tour', 'checklists', 'author'])
    for (const g of groups) expect(g.admin?.description, g.name).toBeTruthy()
  })
})
