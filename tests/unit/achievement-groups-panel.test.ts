import type { Field } from 'payload'
import { describe, expect, it } from 'vitest'

import { AchievementGroups } from '@/collections/AchievementGroups'

// El formulario del metalogro (odd/tasks/panel-escritura.md, T4, S3 y S6): se reordena sin
// cambiar lo que se guarda.

const names = (fields: Field[]): string[] =>
  fields.flatMap((field) => {
    if (field.type === 'ui') return []
    if ('name' in field && field.name) return [field.name]
    if ('fields' in field) return names(field.fields)
    return []
  })

const fields = AchievementGroups.fields

describe('metalogro: lo guardado no cambia', () => {
  it('guarda los mismos campos con el mismo tipo', () => {
    expect(names(fields).sort()).toEqual(
      [
        'category',
        'guides',
        'intro',
        'name',
        'order',
        'representative',
        'section',
        'slug',
        'state',
      ].sort(),
    )
  })
})

describe('metalogro: el formulario nuevo', () => {
  it('empieza con la tarjeta de contexto y la nota de DofusDB', () => {
    const [first, second] = fields as {
      type: string
      admin?: { components?: { Field?: { path: string } } }
    }[]
    expect(first!.type).toBe('ui')
    expect(first!.admin?.components?.Field?.path).toContain('DocContext')
    expect(second!.type).toBe('ui')
    expect(second!.admin?.components?.Field?.path).toContain('PanelNote')
  })

  it('«Lo que lee la gente», «Cómo sale en /metalogros» y los datos técnicos, en ese orden', () => {
    const groups = fields.filter((f) => f.type === 'collapsible') as {
      label: string
      fields: Field[]
      admin?: { initCollapsed?: boolean }
    }[]
    expect(groups.map((g) => g.label)).toEqual([
      'Lo que lee la gente',
      'Cómo sale en /metalogros',
      'Datos técnicos: orden',
    ])
    expect(names(groups[0]!.fields)).toEqual(['name', 'intro', 'guides'])
    expect(names(groups[1]!.fields)).toEqual(['section', 'representative'])
    expect(names(groups[2]!.fields)).toEqual(['order'])
    expect(groups[2]!.admin?.initCollapsed).toBe(true)
  })

  it('la categoría de DofusDB va a la vista, bajo el aviso; la dirección, en la barra lateral', () => {
    // Un metalogro nuevo empieza por su categoría, y la dirección es obligatoria: nada plegado.
    const top = names(fields)
    expect(top.indexOf('category')).toBe(top.indexOf('dofusDbBanner') + 1)
    const slug = fields.find((f) => 'name' in f && f.name === 'slug') as Field & {
      admin: { position?: string }
    }
    expect(slug.admin.position).toBe('sidebar')
  })

  it('la sección sale como tarjetas y se llama «Sección del índice»', () => {
    const section = flat().find((f) => 'name' in f && f.name === 'section') as Field & {
      label: string
      admin: { components: { Field: { path: string; clientProps: { cards: object } } } }
      options: { value: string }[]
    }
    expect(section.label).toBe('Sección del índice')
    expect(section.admin.components.Field.path).toContain('OptionCards')
    expect(Object.keys(section.admin.components.Field.clientProps.cards)).toEqual(
      section.options.map((o) => o.value),
    )
  })

  it('el representante se llama «Personaje de la tarjeta»', () => {
    const rep = flat().find((f) => 'name' in f && f.name === 'representative') as { label: string }
    expect(rep.label).toBe('Personaje de la tarjeta')
  })

  it('el botón de DofusDB sigue en la categoría y ningún campo repite la nota', () => {
    const all = flat() as {
      name?: string
      admin?: { components?: { Description?: { path: string } } }
    }[]
    const category = all.find((f) => f.name === 'category')!
    expect(category.admin?.components?.Description?.path).toContain('DofusDbFill')
    expect(
      all.filter((f) => f.admin?.components?.Description?.path.includes('DofusDbNote')),
    ).toEqual([])
  })

  it('hay una vista de la ficha del índice', () => {
    const preview = flat().find((f) => 'name' in f && f.name === 'tilePreview') as {
      type: string
      admin: { components: { Field: string } }
    }
    expect(preview.type).toBe('ui')
    expect(preview.admin.components.Field).toContain('metalogro-admin/TilePreview')
  })
})

function flat(list: Field[] = fields): Field[] {
  return list.flatMap((field) => ('fields' in field ? [field, ...flat(field.fields)] : [field]))
}
