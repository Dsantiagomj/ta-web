import type { ArrayField, Field, GroupField, SelectField, TabsField } from 'payload'
import { describe, expect, it } from 'vitest'

import { layoutFields } from './helpers/fields'

import { Checklists } from '@/collections/Checklists'
import { checklistStrings } from '@/lib/checklists/strings'

// El editor de checklists tras el rediseño (odd/tasks/panel-escritura.md, S2-S4): pestañas,
// tarjeta de contexto y piezas propias. Nada de esto cambia lo guardado (S3).

const named = (fields: Field[]) =>
  fields.flatMap((field) => ('name' in field && field.name ? [field.name] : []))
const find = (fields: Field[], name: string) =>
  layoutFields(fields).find((field) => 'name' in field && field.name === name)!
const docTabs = Checklists.fields.find((field) => field.type === 'tabs') as TabsField
const steps = find(Checklists.fields, 'steps') as ArrayField
const stepTabs = steps.fields.find((field) => field.type === 'tabs') as TabsField
const segments = find(steps.fields, 'segments') as ArrayField

describe('checklists: la pantalla', () => {
  it('abre con la tarjeta «Se ve en»: qué es y dónde se ve', () => {
    const first = Checklists.fields[0]
    expect(first).toMatchObject({
      name: 'context',
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '/components/admin/DocContext#DocContext',
            clientProps: {
              kind: 'Checklist',
              shows: [
                { text: 'su página {path}', path: '/{slug}' },
                { text: 'el índice {path}', path: '/checklists' },
                { text: 'el menú Dofus' },
              ],
            },
          },
        },
      },
    })
  })

  it('tiene las pestañas Pasos, Antes de empezar, Tarjeta del índice y Ajustes, cada una con su ayuda', () => {
    expect(docTabs.tabs.map((tab) => tab.label)).toEqual([
      'Pasos',
      'Antes de empezar',
      'Tarjeta del índice',
      'Ajustes',
    ])
    for (const tab of docTabs.tabs) {
      expect((tab.admin as { description?: string }).description).toBeTruthy()
      // Sin nombre: no guardan sus campos dentro de un grupo.
      expect('name' in tab && tab.name).toBeFalsy()
    }
  })

  it('cada parte va en su pestaña', () => {
    const [pasos, antes, tarjeta, ajustes] = docTabs.tabs.map((tab) => named(tab.fields))
    expect(pasos).toEqual(expect.arrayContaining(['stepOutline', 'steps', 'completedBy']))
    expect(antes).toEqual(['prerequisites'])
    expect(tarjeta).toEqual(['card'])
    expect(ajustes).toEqual(
      expect.arrayContaining(['description', 'dofusGuide', 'kind', 'ambience', 'order']),
    )
  })

  it('el estado y «En la web» se quedan en la barra lateral; nada más', () => {
    const sidebar = Checklists.fields.filter(
      (field) =>
        'admin' in field &&
        (field.admin as { position?: string } | undefined)?.position === 'sidebar',
    )
    expect(named(sidebar)).toEqual(['publishStatus', 'slug', 'state'])
  })

  it('el nombre va arriba de las pestañas, siempre a la vista: es obligatorio', () => {
    const above = Checklists.fields.filter(
      (field) =>
        field.type !== 'tabs' &&
        (field.admin as { position?: string; hidden?: boolean } | undefined)?.position !==
          'sidebar' &&
        !(field.admin as { hidden?: boolean } | undefined)?.hidden,
    )
    expect(named(above)).toEqual(['context', 'name'])
  })

  it('el enlace a Squarespace va plegado al final de Ajustes; el orden, obligatorio, a la vista', () => {
    const settings = docTabs.tabs[3]!.fields
    const fold = settings.at(-1)!
    expect(fold).toMatchObject({ type: 'collapsible', admin: { initCollapsed: true } })
    expect((fold as { label: string }).label).toBe('Datos técnicos: enlace a Squarespace')
    expect(named((fold as { fields: Field[] }).fields)).toEqual(['legacyHref'])
    expect(named(settings)).toContain('order')
  })

  it('los campos guardados son los de siempre: ni uno más ni uno menos (S3)', () => {
    const stored = named(layoutFields(Checklists.fields)).filter(
      (name) => !['context', 'publishStatus', 'stepOutline'].includes(name),
    )
    expect(stored.sort()).toEqual(
      [
        'name',
        'slug',
        'state',
        'kind',
        'ambience',
        'soulsQuest',
        'soulOverrides',
        'legacyHref',
        'order',
        'description',
        'dofusGuide',
        'card',
        'prerequisites',
        'steps',
        'needsFromGuides',
        'completedBy',
        'legacy',
        'importSnapshot',
        'contentUpdatedAt',
      ].sort(),
    )
  })

  it('el tipo y el ambiente son tarjetas que explican cada opción, con los mismos valores', () => {
    for (const name of ['kind', 'ambience']) {
      const select = find(Checklists.fields, name) as SelectField
      const components = (select.admin as { components: { Field: { path: string } } }).components
      expect(components.Field.path).toBe('/components/admin/OptionCards#OptionCards')
    }
    const kind = find(Checklists.fields, 'kind') as SelectField
    expect(kind.options).toEqual([
      { value: 'steps', label: 'Pasos de una guía' },
      { value: 'souls', label: 'Almas de una misión' },
    ])
    const cards = (
      kind.admin as { components: { Field: { clientProps: { cards: Record<string, unknown> } } } }
    ).components.Field.clientProps.cards
    expect(Object.keys(cards)).toEqual(['steps', 'souls'])
  })
})

describe('checklists: los tramos del texto', () => {
  it('los tipos se llaman Texto, Dejar una misión a medias y Terminar misiones pendientes', () => {
    expect((find(segments.fields, 'kind') as SelectField).options).toEqual([
      { value: 'plain', label: 'Texto' },
      { value: 'stop', label: 'Dejar una misión a medias' },
      { value: 'resolve', label: 'Terminar misiones pendientes' },
      { value: 'note', label: 'Nota' },
      { value: 'tip', label: 'Consejo' },
      { value: 'must', label: 'Hay que hacerlo' },
      { value: 'includes', label: 'Incluye' },
    ])
    expect(checklistStrings.segmentKinds.stop).toBe('Dejar una misión a medias')
  })

  it('el tipo explica lo que hace con su propia ayuda, que lee el valor actual', () => {
    const kind = find(segments.fields, 'kind') as SelectField
    expect((kind.admin as { components: { Description: unknown } }).components.Description).toBe(
      '/components/checklist-admin/SegmentKindHelp#SegmentKindHelp',
    )
  })
})

describe('checklists: un paso', () => {
  it('tiene la pestaña «Relación con otros pasos» con «También termina» y «Avanza los pasos»', () => {
    const tab = stepTabs.tabs.find((candidate) => candidate.label === 'Relación con otros pasos')!
    expect(named(tab.fields)).toEqual(expect.arrayContaining(['closes', 'updates']))
    const closes = find(steps.fields, 'closes') as Field & { label: string }
    const updates = find(steps.fields, 'updates') as Field & { label: string }
    expect([closes.label, updates.label]).toEqual(['También termina', 'Avanza los pasos'])
    // Los selectores por nombre siguen siendo los de siempre (A-19).
    for (const field of [closes, updates]) {
      expect((field as { admin: { components: { Field: string } } }).admin.components.Field).toBe(
        '/components/admin/StepRefField#StepRefField',
      )
    }
    expect(tab.admin).toMatchObject({ description: expect.any(String) })
  })

  it('las otras pestañas del paso siguen donde estaban', () => {
    const labels = stepTabs.tabs.map((tab) => tab.label)
    expect(labels).toEqual([
      'Texto',
      'Misiones y logros',
      'Necesitarás',
      'Relación con otros pasos',
      'Imágenes',
    ])
    expect(named(stepTabs.tabs[0]!.fields)).toEqual(
      expect.arrayContaining(['section', 'zone', 'segments', 'note']),
    )
  })

  it('lleva «Así se verá», un campo que no guarda nada', () => {
    const preview = steps.fields.find((field) => 'name' in field && field.name === 'preview')
    expect(preview).toMatchObject({
      type: 'ui',
      admin: { components: { Field: '/components/checklist-admin/StepPreview#StepPreview' } },
    })
  })
})

describe('checklists: la tarjeta del índice', () => {
  const card = find(Checklists.fields, 'card') as GroupField
  const area = (name: string) => find(card.fields, name) as Field & { label: string }

  it('el encuadre del PNJ son deslizadores con los mismos números y límites', () => {
    const slider = '/components/checklist-admin/NpcSlider#NpcSlider'
    for (const [name, label, min, max, fallback] of [
      ['npcHeight', 'Tamaño', 20, 120, 52],
      ['npcRight', 'Hacia la derecha', -80, 40, -14],
      ['npcTop', 'Altura', -20, 60, 9],
    ] as const) {
      const field = area(name) as Field & { min: number; max: number }
      expect(field).toMatchObject({ type: 'number', label, min, max })
      expect(
        (field as unknown as { admin: { components: { Field: unknown } } }).admin.components.Field,
      ).toEqual({ path: slider, clientProps: { fallback } })
    }
  })

  it('la tarjeta de prueba va dentro del grupo, sin guardar nada', () => {
    const preview = card.fields.find((field) => 'name' in field && field.name === 'preview')
    expect(preview).toMatchObject({
      type: 'ui',
      admin: { components: { Field: '/components/checklist-admin/CardPreview#CardPreview' } },
    })
  })

  it('ya no va en la barra lateral: tiene su pestaña', () => {
    expect((card.admin as { position?: string }).position).toBeUndefined()
  })
})

describe('checklists: los prerrequisitos', () => {
  it('la clave de cada fila explica para qué sirve y que se escribe una vez', () => {
    const prerequisites = find(Checklists.fields, 'prerequisites') as GroupField
    const groups = find(prerequisites.fields, 'groups') as ArrayField
    const rows = find(groups.fields, 'rows') as ArrayField
    const key = find(rows.fields, 'key') as Field & { admin: { description: string } }
    expect(key.admin.description).toMatch(/Guarda lo que cada persona marcó/)
    expect(key.admin.description).toMatch(/queda fija/)
  })
})
