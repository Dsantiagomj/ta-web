import type { CollectionConfig, Field, SelectFieldSingleValidation, Tab } from 'payload'
import { select } from 'payload/shared'

import { CalloutBlock } from '../blocks/CalloutBlock'
import { FightBlock } from '../blocks/FightBlock'
import { ImageBlock } from '../blocks/ImageBlock'
import { RichTextBlock } from '../blocks/RichTextBlock'
import { StepBlock } from '../blocks/StepBlock'
import { TableBlock } from '../blocks/TableBlock'
import { VideoBlock } from '../blocks/VideoBlock'
import type { SectionPageStrings } from '../lib/section-pages/strings'
import { pageAdminStrings as t } from '../lib/site-pages/admin-strings'
import { docContextField, pageEditorTabs, seoGroup } from '../lib/site-pages/editor'
import { stateField } from './achievement-fields'
import { adminOrNotImported } from './editorial-access'
import { validateOptionalUrl } from './Media'
import { validateSlug } from './QuestGuides'
import { importSnapshotField, publishedCollection } from './published-collection'
import { sectionPagesRevalidation } from './revalidate-guides'
import { copySlugOnDuplicate } from './root-slug'
import { SLUG_LABEL, slugAdmin } from './slug-field'

// Lo que comparten las páginas de clase y de mazmorra de Torre (backlog S-10 y S-11): el
// título, la dirección de su web, su estado y su enlace a Squarespace, si salen en el menú,
// el texto con los bloques de las guías, el SEO y la marca de la importación. Como las páginas
// sueltas, pero sin página pública todavía: mientras no la haya, no pueden estar Publicadas.

type SectionPageSlug = 'class-pages' | 'dungeon-pages'

export interface SectionPageOptions {
  slug: SectionPageSlug
  labels: { singular: string; plural: string }
  strings: SectionPageStrings
  /** La tarjeta de arriba: qué es y qué dice de su página. */
  context: { kind: string; where: string }
  /** Los campos propios de la barra lateral, tras el estado. */
  sidebar?: Field[]
  /** Las pestañas propias, delante de la del texto. */
  tabsBefore?: Tab[]
}

/** «Publicada» llevaría a una página que aún no existe: se pide En preparación. */
const notPublishedYet =
  (message: string): SelectFieldSingleValidation =>
  (value, options) =>
    value === 'published' ? message : select(value, options)

/** Las colecciones de las páginas de clase y de mazmorra, con sus campos propios. */
export function sectionPageCollection(options: SectionPageOptions): CollectionConfig {
  const { slug, strings: s, context } = options
  return publishedCollection({
    slug,
    labels: options.labels,
    admin: {
      useAsTitle: 'title',
      defaultColumns: ['title', 'state', '_status', 'updatedAt'],
      listSearchableFields: ['title', 'slug'],
    },
    // Lo importado de Squarespace solo lo borra un administrador (backlog A-15).
    canDelete: adminOrNotImported('importSnapshot'),
    // El menú lee lo publicado con caché: cambiar lo publicado o borrarlo la caduca.
    revalidation: sectionPagesRevalidation(slug),
    fields: [
      docContextField(context.kind, context.where),
      // Pestañas sin nombre: solo ordenan el formulario; los datos se guardan igual (A-22).
      pageEditorTabs({
        fields: [
          {
            name: 'title',
            label: 'Título',
            type: 'text',
            required: true,
            localized: true,
            admin: { description: s.titleDescription },
          },
          {
            name: 'body',
            label: 'Contenido',
            labels: { singular: 'Bloque', plural: 'Bloques' },
            type: 'blocks',
            admin: { description: s.bodyDescription },
            blocks: [
              RichTextBlock,
              ImageBlock,
              VideoBlock,
              CalloutBlock,
              FightBlock,
              TableBlock,
              StepBlock,
            ],
          },
          {
            name: 'inMenu',
            label: 'Sale en el menú',
            type: 'checkbox',
            defaultValue: true,
            admin: { description: s.inMenuDescription },
          },
          {
            name: 'menuName',
            label: 'Nombre en el menú',
            type: 'text',
            localized: true,
            admin: { description: s.menuNameDescription },
          },
          seoGroup(),
        ],
        where: ['inMenu', 'menuName'],
        whereHelp: t.tabs.whereSection,
        preview: { showMenu: true },
        legacyHref: {
          name: 'legacyHref',
          label: 'Enlace en Squarespace',
          type: 'text',
          validate: validateOptionalUrl,
          admin: {
            condition: (data) => data?.state === 'preparing',
            description: s.legacyHrefDescription,
          },
        },
        tabsBefore: options.tabsBefore,
      }),
      {
        // En la barra lateral: es obligatoria y nada la rellena (como en las páginas sueltas).
        name: 'slug',
        label: SLUG_LABEL,
        type: 'text',
        required: true,
        unique: true,
        index: true,
        validate: validateSlug,
        hooks: { beforeDuplicate: [copySlugOnDuplicate] },
        admin: slugAdmin(s.slugDescription),
      },
      {
        ...stateField,
        hasMany: false,
        validate: notPublishedYet(s.notYet),
        admin: { ...stateField.admin, description: s.stateDescription },
      },
      ...(options.sidebar ?? []),
      importSnapshotField(),
    ],
  })
}
