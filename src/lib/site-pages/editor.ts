import type { Field, TabsField, UIField } from 'payload'

import { foldTechnical, placeInTabs } from '../../collections/field-tabs'
import type { ContextShow } from '../admin/doc-context'

import { pageAdminStrings as t } from './admin-strings'

// El panel que comparten las páginas sueltas, de clase y de mazmorra (odd/tasks/panel-escritura
// .md, S7): la tarjeta de arriba, «En Google» y «Dónde va». Solo coloca campos y añade piezas
// `ui`: no cambia lo guardado.

/** La tarjeta de arriba: qué es el documento y dónde se ve. No guarda nada. */
export function docContextField(kind: string, where: string, shows: ContextShow[] = []): UIField {
  return {
    name: 'docContext',
    label: t.context.label,
    type: 'ui',
    admin: {
      components: {
        Field: {
          path: '/components/admin/DocContext#DocContext',
          clientProps: { kind, where, ...(shows.length ? { shows } : {}) },
        },
      },
    },
  }
}

/** Los campos SEO de siempre (el grupo `seo`), con su ayuda de qué se rellena si están vacíos. */
export const seoGroup = (): Field => ({
  name: 'seo',
  label: t.seo.label,
  type: 'group',
  fields: [
    {
      name: 'metaTitle',
      label: t.seo.metaTitle,
      type: 'text',
      localized: true,
      admin: { description: t.seo.metaTitleHelp },
    },
    {
      name: 'metaDescription',
      label: t.seo.metaDescription,
      type: 'textarea',
      localized: true,
      maxLength: 160,
      admin: { description: t.seo.metaDescriptionHelp },
    },
  ],
})

const searchPreviewField: UIField = {
  name: 'searchPreview',
  type: 'ui',
  admin: { components: { Field: '/components/page-admin/SearchPreview#SearchPreview' } },
}

const wherePreviewField = (clientProps: {
  parentCollection?: string
  showMenu?: boolean
}): UIField => ({
  name: 'wherePreview',
  type: 'ui',
  admin: {
    components: {
      Field: { path: '/components/page-admin/WherePreview#WherePreview', clientProps },
    },
  },
})

interface EditorFields {
  /** Los campos con nombre que ya existen: título, texto, dirección, SEO y lo de «Dónde va». */
  fields: Field[]
  /** El enlace a Squarespace: va plegado en «Datos técnicos». */
  legacyHref: Field
  /** Los de «Dónde va», en este orden (la página superior, la dirección, el menú). */
  where: string[]
  whereHelp: string
  preview: { parentCollection?: string; showMenu?: boolean }
  /** Las pestañas propias que van delante (los builds de las clases). */
  tabsBefore?: TabsField['tabs']
}

/** Las pestañas Contenido, Dónde va y En Google, con sus vistas previas y «Datos técnicos». */
export function pageEditorTabs(options: EditorFields): TabsField {
  const placed = placeInTabs(
    [...options.fields, searchPreviewField, wherePreviewField(options.preview)],
    [
      { label: t.tabs.content, description: t.tabs.contentHelp, names: ['title', 'body'] },
      {
        label: t.tabs.where,
        description: options.whereHelp,
        names: [...options.where, 'wherePreview'],
      },
      { label: t.tabs.seo, description: t.tabs.seoHelp, names: ['seo', 'searchPreview'] },
    ],
  )
  const where = placed.tabs[1]!
  where.fields.push(foldTechnical(t.technicalDetail, [options.legacyHref]))
  return { ...placed, tabs: [...(options.tabsBefore ?? []), ...placed.tabs] }
}

/** El panel de un campo que estaba en la barra lateral y pasa a una pestaña: sin su posición. */
export function inTab<T extends { position?: string }>(admin: T): Omit<T, 'position'> {
  const { position: _position, ...rest } = admin
  return rest
}
