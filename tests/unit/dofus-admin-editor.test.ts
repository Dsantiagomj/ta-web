import type { Block, BlocksField, CheckboxField, Field, TabsField, UIField } from 'payload'
import { describe, expect, it } from 'vitest'

import { layoutFields } from './helpers/fields'

import { DofusGuides } from '@/collections/DofusGuides'
import { blockThumbnails } from '@/lib/admin/block-thumbnails'

// El editor de las guías de Dofus en el panel (odd/tasks/panel-escritura.md, T3, S2, S3, S5):
// solo etiquetas, ayudas y cómo se elige; ningún campo guardado cambia de nombre.

type Admin = Record<string, unknown>
const adminOf = (target: { admin?: unknown }) => (target.admin ?? {}) as Admin

const tabs = (DofusGuides.fields.find((f) => f.type === 'tabs') as TabsField).tabs
const named = (name: string): Field => {
  const found = layoutFields(DofusGuides.fields).find((f) => 'name' in f && f.name === name)
  if (!found) throw new Error(`Falta ${name}`)
  return found
}
const blocksOf = (name: string): Block[] => (named(name) as BlocksField).blocks
const block = (slug: string): Block =>
  blocksOf('parts')
    .concat(blocksOf('body'))
    .find((candidate) => candidate.slug === slug)!

const needRows = (): Block[] => {
  const groups = (named('needs') as { fields: Field[] }).fields.find(
    (f) => 'name' in f && f.name === 'groups',
  ) as { fields: Field[] }
  const rows = groups.fields.find((f) => 'name' in f && f.name === 'rows') as BlocksField
  return rows.blocks
}

describe('las pestañas del editor', () => {
  it('son Contenido, Ficha y tarjeta, Necesitarás y Ajustes, cada una con su línea de ayuda', () => {
    expect(tabs.map((tab) => tab.label)).toEqual([
      'Contenido',
      'Ficha y tarjeta',
      'Necesitarás',
      'Ajustes',
    ])
    for (const tab of tabs) {
      expect('name' in tab && tab.name, String(tab.label)).toBeFalsy()
      expect(String(adminOf(tab).description ?? '').length, String(tab.label)).toBeGreaterThan(10)
    }
  })

  it('Ajustes: el orden a la vista y el enlace antiguo plegado; la dirección, en la barra lateral', () => {
    const ajustes = tabs[3]!
    const fold = ajustes.fields.find((f) => f.type === 'collapsible')
    expect(fold).toMatchObject({
      label: 'Datos técnicos: enlace antiguo',
      admin: { initCollapsed: true },
    })
    const names = layoutFields(ajustes.fields).flatMap((f) => ('name' in f ? [f.name] : []))
    expect(names).toEqual(['order', 'originalUrl'])
    // Obligatoria y sin relleno automático: a la vista en una guía nueva.
    expect(adminOf(named('slug')).position).toBe('sidebar')
  })

  it('«Dirección original» es el enlace antiguo de Squarespace, para las redirecciones', () => {
    const field = named('originalUrl')
    expect(field).toMatchObject({ label: 'Dirección original' })
    expect(String(adminOf(field).description)).toContain('Squarespace')
    expect(adminOf(field).position).toBeUndefined()
  })

  it('ningún campo guardado cambia: sus nombres y el de los bloques siguen igual', () => {
    const stored = layoutFields(DofusGuides.fields).flatMap((f) => ('name' in f ? [f.name] : []))
    expect(stored.sort()).toEqual(
      [
        'dofus',
        'name',
        'slug',
        'state',
        'order',
        'intro',
        'parts',
        'body',
        'outro',
        'level',
        'tag',
        'color',
        'egg',
        'aliases',
        'prerequisites',
        'rewards',
        'checklist',
        'video',
        'videoPoster',
        'needs',
        'importSnapshot',
        'originalUrl',
        'contentUpdatedAt',
        'publishStatus',
        'context',
        'cardPreview',
      ].sort(),
    )
    expect(blocksOf('parts').map((b) => b.slug)).toEqual([
      'dofusAchievement',
      'dofusMetalogro',
      'dofusQuests',
      'dofusQuest',
      'dofusNote',
    ])
  })
})

describe('la tarjeta de arriba', () => {
  it('es el primer campo, no guarda nada y dice dónde se ve la guía', () => {
    const first = DofusGuides.fields[0] as UIField
    expect(first).toMatchObject({ type: 'ui', name: 'context' })
    const Field = (first.admin?.components as { Field: { path: string; clientProps: never } }).Field
    expect(Field.path).toBe('/components/admin/DocContext#DocContext')
    expect(Field.clientProps).toMatchObject({
      kind: 'Guía de Dofus',
      shows: [
        { text: 'su página {path}', path: '/{slug}' },
        { text: 'el índice {path}', path: '/guias-dofus' },
        { text: 'el menú Dofus' },
      ],
    })
  })
})

describe('Contenido', () => {
  it('«Logros y misiones» pasa a «Cómo se consigue» y dice lo que ve quien lee', () => {
    const parts = named('parts')
    expect(parts).toMatchObject({ label: 'Cómo se consigue' })
    expect(adminOf(parts).description).toBe(
      'Los logros y misiones que dan el Dofus. En la web sale como una lista con casillas.',
    )
  })

  it('el bloque dofusMetalogro conserva su slug y se llama «Grupo de logros»', () => {
    expect(block('dofusMetalogro').labels).toEqual({
      singular: 'Grupo de logros',
      plural: 'Grupos de logros',
    })
    expect(blockThumbnails.dofusMetalogro).toContain('grupo de logros')
  })

  it('Introducción y Cierre dicen dónde salen', () => {
    expect(String(adminOf(named('intro')).description)).toMatch(/checklist|logros/)
    expect(String(adminOf(named('outro')).description)).toMatch(/paso a paso|vídeo/)
  })

  it('«Nota» ya no se llama igual en cuatro sitios con significados distintos', () => {
    const labelOf = (fields: Field[]) =>
      String((fields.find((f) => 'name' in f && f.name === 'note') as { label: string }).label)
    const labels = [
      // La nota corta junto al nombre de un logro, de una misión o de un objeto.
      labelOf(block('dofusAchievement').fields),
      // La nota de todo Necesitarás.
      labelOf((named('needs') as { fields: Field[] }).fields),
      // El consejo entre los logros y la fila escrita a mano de Necesitarás.
      String((block('dofusNote').labels as { singular: string }).singular),
      String(
        (needRows().find((b) => b.slug === 'needNote')!.labels as { singular: string }).singular,
      ),
    ]
    expect(new Set(labels).size).toBe(labels.length)
    expect(labels).not.toContain('Nota')
  })
})

describe('«Qué misiones enseña»', () => {
  const field = () => {
    const achievement = block('dofusAchievement')
    return achievement.fields.find((f) => 'name' in f && f.name === 'pageQuests') as CheckboxField
  }

  it('sigue siendo la misma casilla guardada, con su valor de siempre', () => {
    expect(field()).toMatchObject({
      type: 'checkbox',
      label: 'Qué misiones enseña',
      defaultValue: true,
    })
  })

  it('se elige con dos tarjetas que explican lo que hace cada opción', () => {
    const Field = (
      field().admin?.components as {
        Field: {
          path: string
          clientProps: { cards: Record<string, { title: string; help: string }> }
        }
      }
    ).Field
    expect(Field.path).toBe('/components/admin/OptionCards#OptionCards')
    expect(Field.clientProps.cards).toEqual({
      true: {
        title: 'Las de su página de logro',
        help: 'Toma las misiones, en orden, de la página del logro. Si allí cambian, aquí también.',
      },
      false: {
        title: 'Otras que elijo',
        help: 'Eliges tú las misiones de este logro, con su texto y su guía. No cambian si cambia la página del logro.',
      },
    })
  })
})

describe('Ficha y tarjeta', () => {
  const ficha = tabs[1]!
  const names = layoutFields(ficha.fields).flatMap((f) => ('name' in f ? [f.name] : []))

  it('arranca con la vista previa de la tarjeta del índice, que no guarda nada', () => {
    const preview = ficha.fields[0] as UIField
    expect(preview).toMatchObject({ type: 'ui', name: 'cardPreview' })
    expect((preview.admin?.components as { Field: string }).Field).toBe(
      '/components/dofus-admin/DofusCardPreview#DofusCardPreview',
    )
    expect(names).toContain('color')
  })

  it('las ayudas dicen lo que hace cada campo en la web', () => {
    const help = (name: string) => String(adminOf(named(name)).description)
    expect(help('tag')).toContain('pastilla')
    expect(help('color')).toContain('brillo del huevo')
    expect(help('aliases')).toContain('No se ven')
    // La web saca el vídeo en su sección, no como un botón (DofusVideo).
    expect(help('video')).toBe(
      'Pega el enlace de YouTube. Sin vídeo, no sale la sección «El vídeo de Torre».',
    )
  })
})
