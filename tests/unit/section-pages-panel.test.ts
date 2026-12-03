import type { CollectionConfig, Field, TabsField } from 'payload'
import { describe, expect, it } from 'vitest'

import { layoutFields } from './helpers/fields'

import { ClassPages } from '@/collections/ClassPages'
import { DungeonPages } from '@/collections/DungeonPages'
import { Pages } from '@/collections/Pages'

// El panel de las páginas sueltas, de clase y de mazmorra (odd/tasks/panel-escritura.md, S2,
// S3 y S7): la tarjeta de arriba, tres pestañas con su ayuda y «Datos técnicos» plegado.

const ALL: [string, CollectionConfig, string][] = [
  ['pages', Pages, 'Página suelta'],
  ['class-pages', ClassPages, 'Clase'],
  ['dungeon-pages', DungeonPages, 'Mazmorra'],
]

const tabsOf = (collection: CollectionConfig) =>
  (collection.fields.find((f) => f.type === 'tabs') as TabsField).tabs

const names = (fields: Field[]) =>
  layoutFields(fields).flatMap((f) => ('name' in f && f.name ? [f.name] : []))

const tab = (collection: CollectionConfig, label: string) => {
  const found = tabsOf(collection).find((t) => t.label === label)
  if (!found) throw new Error(`Falta la pestaña ${label}`)
  return found
}

describe.each(ALL)('panel de %s', (_slug, collection, kind) => {
  it('abre con la tarjeta de qué es y dónde se ve', () => {
    const [first] = collection.fields
    expect(first).toMatchObject({ type: 'ui', name: 'docContext' })
    const component = (
      first as { admin: { components: { Field: { path: string; clientProps: { kind: string } } } } }
    ).admin.components.Field
    expect(component.path).toBe('/components/admin/DocContext#DocContext')
    expect(component.clientProps.kind).toBe(kind)
  })

  it('tiene Contenido, Dónde va y En Google, cada una con su línea de ayuda', () => {
    const labels = tabsOf(collection).map((t) => t.label)
    expect(labels).toEqual(expect.arrayContaining(['Contenido', 'Dónde va', 'En Google']))
    for (const label of ['Contenido', 'Dónde va', 'En Google']) {
      expect(tab(collection, label).admin?.description, label).toBeTruthy()
    }
  })

  it('Contenido lleva el título y el texto; Dónde va, la vista de la dirección', () => {
    expect(names(tab(collection, 'Contenido').fields)).toEqual(
      expect.arrayContaining(['title', 'body']),
    )
    expect(names(tab(collection, 'Dónde va').fields)).toContain('wherePreview')
  })

  it('el enlace de Squarespace va en Datos técnicos, plegado', () => {
    const where = tab(collection, 'Dónde va').fields
    const folded = where.find((f) => f.type === 'collapsible')
    expect(folded).toMatchObject({
      label: 'Datos técnicos: enlace antiguo',
      admin: { initCollapsed: true },
    })
    expect(names((folded as { fields: Field[] }).fields)).toEqual(['legacyHref'])
  })

  it('En Google trae sus campos con ayuda y la vista previa', () => {
    const fields = tab(collection, 'En Google').fields
    const seo = fields.find((f) => f.type === 'group') as Field & { fields: Field[]; label: string }
    expect(seo.label).toBe('En Google')
    expect(seo.fields.map((f) => 'label' in f && f.label)).toEqual([
      'Título en Google',
      'Descripción en Google',
    ])
    for (const f of seo.fields) {
      expect((f as { admin?: { description?: string } }).admin?.description).toMatch(/Vacío/)
    }
    expect(fields.some((f) => f.type === 'ui' && f.name === 'searchPreview')).toBe(true)
  })

  it('Dónde va enseña las migas y la dirección', () => {
    const preview = tab(collection, 'Dónde va').fields.find(
      (f) => f.type === 'ui' && f.name === 'wherePreview',
    ) as { admin: { components: { Field: { path: string } } } }
    expect(preview.admin.components.Field.path).toBe(
      '/components/page-admin/WherePreview#WherePreview',
    )
  })

  it('el estado y la dirección se quedan en la barra lateral: la dirección es obligatoria', () => {
    const all = layoutFields(collection.fields)
    const state = all.find((f) => 'name' in f && f.name === 'state') as Field
    expect((state as { admin?: { position?: string } }).admin?.position).toBe('sidebar')
    const slug = all.find((f) => 'name' in f && f.name === 'slug') as Field
    expect((slug as { admin?: { position?: string } }).admin?.position).toBe('sidebar')
  })

  it('no cambia lo guardado: los mismos campos de siempre, ni uno más', () => {
    const stored = names(collection.fields).filter(
      (n) => !['docContext', 'searchPreview', 'wherePreview', 'publishStatus'].includes(n),
    )
    const base = ['title', 'slug', 'state', 'legacyHref', 'body', 'seo', 'importSnapshot']
    expect(stored).toEqual(expect.arrayContaining(base))
    const extra = stored.filter((n) => !base.includes(n)).sort()
    const expected = {
      pages: ['contentUpdatedAt', 'parent'],
      'class-pages': ['inMenu', 'menuName', 'pvmBuilds', 'pvpBuilds'],
      'dungeon-pages': ['dungeon', 'inMenu', 'menuName'],
    }[collection.slug]
    expect(extra).toEqual(expected)
  })
})

describe('Páginas sueltas', () => {
  it('«Página superior» pasa a «Va dentro de» y avisa de que no cambia la dirección', () => {
    const parent = layoutFields(Pages.fields).find(
      (f) => 'name' in f && f.name === 'parent',
    ) as Field & {
      label: string
      admin: { description: string }
    }
    expect(parent.label).toBe('Va dentro de')
    expect(parent.admin.description).toMatch(/migas/)
    expect(parent.admin.description).toMatch(/No cambia la dirección/)
    expect(names(tab(Pages, 'Dónde va').fields)).toContain('parent')
  })

  it('«Dónde va» consulta la colección de la página superior', () => {
    const preview = tab(Pages, 'Dónde va').fields.find(
      (f) => f.type === 'ui' && f.name === 'wherePreview',
    ) as {
      admin: { components: { Field: { clientProps: unknown } } }
    }
    expect(preview.admin.components.Field.clientProps).toEqual({ parentCollection: 'pages' })
  })

  it('la tarjeta enseña su dirección', () => {
    const card = Pages.fields[0] as {
      admin: { components: { Field: { clientProps: { shows: unknown } } } }
    }
    expect(card.admin.components.Field.clientProps.shows).toEqual([
      { text: '{path}', path: '/{slug}' },
    ])
  })
})

describe('Clases y mazmorras', () => {
  it('Dónde va lleva «Sale en el menú» y «Nombre en el menú»', () => {
    for (const collection of [ClassPages, DungeonPages]) {
      expect(names(tab(collection, 'Dónde va').fields)).toEqual(
        expect.arrayContaining(['inMenu', 'menuName']),
      )
    }
  })

  it('las clases conservan su pestaña Builds', () => {
    expect(names(tab(ClassPages, 'Builds').fields)).toEqual(['pvmBuilds', 'pvpBuilds'])
  })

  it('su tarjeta no enlaza una página que aún no existe', () => {
    for (const collection of [ClassPages, DungeonPages]) {
      const card = collection.fields[0] as {
        admin: { components: { Field: { clientProps: { shows?: unknown } } } }
      }
      expect(card.admin.components.Field.clientProps.shows ?? []).toEqual([])
    }
  })
})
