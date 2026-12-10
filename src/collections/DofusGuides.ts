import type { Block, CollectionConfig, Field } from 'payload'

import { CalloutBlock } from '../blocks/CalloutBlock'
import { FightBlock } from '../blocks/FightBlock'
import { ImageBlock } from '../blocks/ImageBlock'
import { RichTextBlock } from '../blocks/RichTextBlock'
import { StepBlock } from '../blocks/StepBlock'
import { TableBlock } from '../blocks/TableBlock'
import { VideoBlock } from '../blocks/VideoBlock'
import { validateOptionalVideoUrl } from '../lib/guides/video'
import { validateColor } from '../lib/dofus-guides/color'
import { needGroupOptions } from '../lib/dofus-guides/need-groups'
import { siteOrWebHref } from '../lib/dofus-guides/links'
import { dofusGuideStrings } from '../lib/dofus-guides/strings'
import { stateField } from './achievement-fields'
import { refuseReferencedDelete } from './delete-guard'
import {
  lockedOnceSet,
  adminOrNotImported,
  clearOnDuplicate,
  isPanelUser,
  readPublishedOrAll,
  importMarkerAccess,
  isPanelUserField,
} from './editorial-access'
import { originalUrlAdmin, validateOptionalUrl } from './Media'
import { validateSlug } from './QuestGuides'
import { dofusGuidesRevalidation } from './revalidate-guides'
import { rejectSharedSlug } from './root-slug'
import { applySlugMove, trackSlugMove } from './slug-redirects'
import { rowLabel } from './row-label'
import { SLUG_LABEL, slugAdmin } from './slug-field'
import { foldTechnical } from './field-tabs'
import { panelStrings } from '../lib/admin/strings'
import { itemPickerComponents } from '../lib/admin/item-picker'
import { pagePreview, withPublishStatus } from '../lib/admin/live-preview'
import { blockImages } from '../lib/admin/block-thumbnails'
import { contentDateField, trackContentDate } from './content-date'

const s = dofusGuideStrings.admin

/** El color del brillo: la misma regla al guardar que en el navegador (src/lib/dofus-guides/color.ts). */
export { validateColor }

type SiblingOptions = { siblingData?: { item?: unknown } }

/** Un objeto sin enlazar necesita su nombre: sin él la fila quedaría vacía. */
function validateNeedName(
  value: string | null | undefined,
  { siblingData }: SiblingOptions,
): true | string {
  if (value?.trim() || siblingData?.item) return true
  return s.needItemNameRequired
}

const note: Field = {
  name: 'note',
  label: s.noteLabel,
  type: 'text',
  localized: true,
  admin: { description: s.noteDescription },
}

// Una fila de Necesitarás: un objeto del juego con su cantidad, que se copia de un clic.
const NeedItemBlock: Block = {
  slug: 'needItem',
  interfaceName: 'DofusNeedItemBlock',
  admin: { images: blockImages('needItem') },
  labels: { singular: 'Objeto', plural: 'Objetos' },
  fields: [
    {
      name: 'item',
      label: 'Objeto',
      type: 'relationship',
      relationTo: 'items',
      admin: { components: itemPickerComponents },
    },
    {
      name: 'quantity',
      label: 'Cantidad',
      type: 'number',
      required: true,
      min: 1,
      defaultValue: 1,
    },
    {
      name: 'name',
      label: 'Nombre',
      type: 'text',
      localized: true,
      validate: validateNeedName,
      admin: { description: s.needItemNameDescription },
    },
    note,
  ],
}

// Una fila de Necesitarás que no es un objeto: un oficio, una mazmorra, kamas o una nota.
const NeedNoteBlock: Block = {
  slug: 'needNote',
  interfaceName: 'DofusNeedNoteBlock',
  admin: { images: blockImages('needNote') },
  labels: s.needNoteLabels,
  fields: [{ name: 'text', label: 'Texto', type: 'richText', required: true, localized: true }],
}

const achievementField: Field = {
  name: 'achievement',
  label: 'Logro',
  type: 'relationship',
  relationTo: 'achievement-pages',
  required: true,
}

type QuestRowSiblings = { siblingData?: { title?: unknown } }

/** Un enlace escrito a mano: una dirección del sitio (/cazadores-cazados) o una web. */
export function validateSiteLink(value: string | null | undefined): true | string {
  if (!value?.trim() || siteOrWebHref(value)) return true
  return s.siteLinkInvalid
}

/** Una fila de misiones sueltas necesita su guía o, si no es una misión, el texto de Torre. */
function validateLooseQuest(value: unknown, { siblingData }: QuestRowSiblings): true | string {
  const title = typeof siblingData?.title === 'string' ? siblingData.title.trim() : ''
  if (value || title) return true
  return s.looseQuestRequired
}

// Las misiones de un logro como las escribe Torre: su texto, las guías que enlaza y su nota.
const ownQuestFields = (dbName: string): Field[] => [
  {
    name: 'pageQuests',
    label: s.pageQuestsLabel,
    type: 'checkbox',
    defaultValue: true,
    admin: {
      // Dos tarjetas que dicen qué hace cada opción; guarda la misma casilla de siempre.
      components: {
        Field: {
          path: '/components/admin/OptionCards#OptionCards',
          clientProps: { cards: s.pageQuestsCards },
        },
      },
    },
  },
  {
    name: 'ownQuests',
    label: s.ownQuestsLabel,
    labels: { singular: 'Misión', plural: 'Misiones' },
    type: 'array',
    // Un nombre de tabla corto: con el de siempre, los índices pasan de 63 caracteres.
    dbName,
    admin: {
      description: s.ownQuestsDescription,
      condition: (_, siblingData) => siblingData?.pageQuests === false,
      components: rowLabel('TextRowLabel', { singular: 'Misión', field: 'title' }),
    },
    fields: [
      {
        name: 'title',
        label: 'Texto',
        type: 'text',
        required: true,
        localized: true,
        admin: { description: s.ownQuestTitleDescription },
      },
      {
        name: 'guides',
        label: 'Guías',
        type: 'relationship',
        relationTo: 'quest-guides',
        hasMany: true,
        admin: { description: s.ownQuestGuidesDescription },
      },
      note,
    ],
  },
  {
    name: 'link',
    label: s.achievementLinkLabel,
    type: 'text',
    validate: validateSiteLink,
    admin: { description: s.achievementLinkDescription },
  },
]

// Un logro con sus misiones: las de Torre o las de su página de logro.
const AchievementPartBlock: Block = {
  slug: 'dofusAchievement',
  interfaceName: 'DofusAchievementBlock',
  admin: { images: blockImages('dofusAchievement') },
  labels: { singular: 'Logro', plural: 'Logros' },
  fields: [achievementField, note, ...ownQuestFields('dofus_ach_quests')],
}

// Un metalogro con sus logros en orden, como el Plateado («Un comienzo ejemplar»).
const MetalogroPartBlock: Block = {
  slug: 'dofusMetalogro',
  interfaceName: 'DofusMetalogroBlock',
  admin: { images: blockImages('dofusMetalogro') },
  // El slug se queda: cambiarlo movería lo guardado. Solo cambia cómo lo llama el panel, porque
  // «Metalogro» se confundía con los metalogros del menú.
  labels: s.metalogroLabels,
  fields: [
    {
      name: 'name',
      label: 'Nombre',
      type: 'text',
      required: true,
      localized: true,
      admin: { description: s.metalogroDescription },
    },
    {
      name: 'achievements',
      label: 'Logros',
      labels: { singular: 'Logro', plural: 'Logros' },
      type: 'array',
      // Con el nombre por defecto, el índice de su tabla de versiones pasa de los 63
      // caracteres de Postgres y se truncaría.
      dbName: 'dofus_meta_ach',
      fields: [achievementField, note, ...ownQuestFields('dofus_meta_ach_q')],
    },
  ],
}

const questTitle: Field = {
  name: 'title',
  label: 'Texto',
  type: 'text',
  localized: true,
  admin: { description: s.questTitleDescription },
}

// Una lista de misiones sueltas con su título, como «También algunas misiones random».
const QuestsPartBlock: Block = {
  slug: 'dofusQuests',
  interfaceName: 'DofusQuestsBlock',
  admin: { images: blockImages('dofusQuests') },
  labels: { singular: 'Misiones sueltas', plural: 'Misiones sueltas' },
  fields: [
    { name: 'title', label: 'Título', type: 'text', localized: true },
    {
      name: 'quests',
      label: 'Misiones',
      labels: { singular: 'Misión', plural: 'Misiones' },
      type: 'array',
      fields: [
        {
          name: 'guide',
          label: 'Guía',
          type: 'relationship',
          relationTo: 'quest-guides',
          validate: validateLooseQuest,
        },
        questTitle,
        {
          name: 'link',
          label: 'Enlace',
          type: 'text',
          validate: validateSiteLink,
          admin: { description: s.looseQuestLinkDescription },
        },
        note,
      ],
    },
  ],
}

// Una misión que es un paso por sí sola, como las de los dioses del Nebuloso.
const QuestPartBlock: Block = {
  slug: 'dofusQuest',
  interfaceName: 'DofusQuestBlock',
  admin: { images: blockImages('dofusQuest') },
  labels: { singular: 'Misión', plural: 'Misiones' },
  fields: [
    {
      name: 'guide',
      label: 'Guía',
      type: 'relationship',
      relationTo: 'quest-guides',
      required: true,
    },
    questTitle,
    note,
  ],
}

// Un consejo de Torre entre los logros, como el de la misión del Cacao.
const NotePartBlock: Block = {
  slug: 'dofusNote',
  interfaceName: 'DofusNoteBlock',
  admin: { images: blockImages('dofusNote') },
  labels: s.partNoteLabels,
  fields: [{ name: 'text', label: 'Texto', type: 'richText', required: true, localized: true }],
}

const richText = (name: string, label: string, description?: string): Field => ({
  name,
  label,
  type: 'richText',
  localized: true,
  ...(description && { admin: { description } }),
})

const orderField: Field = {
  name: 'order',
  label: 'Orden',
  type: 'number',
  required: true,
  access: lockedOnceSet('order'),
  admin: { description: `${s.orderDescription} ${panelStrings.locks.order}` },
}

const slugField: Field = {
  // Sin traducir: la URL es la misma en todos los idiomas. Comparte /<slug> con las guías.
  name: 'slug',
  label: SLUG_LABEL,
  type: 'text',
  required: true,
  unique: true,
  index: true,
  validate: validateSlug,
  // En la barra lateral: es obligatoria y nada la rellena, así que una guía nueva la pide a la
  // vista, no plegada en otra pestaña.
  admin: slugAdmin(s.slugDescription),
}

const originalUrlField: Field = {
  name: 'originalUrl',
  label: s.originalUrlLabel,
  type: 'text',
  validate: validateOptionalUrl,
  // La dirección de la web antigua: no es de la web nueva, un visitante no la ve.
  access: { read: isPanelUserField },
  // La copia es del editor que la hace, no de la importación (A-15).
  hooks: { beforeDuplicate: [clearOnDuplicate] },
  admin: { ...originalUrlAdmin, description: s.originalUrlDescription },
}

// Las guías de los Dofus de Torre: qué pide cada Dofus y qué logros y misiones lo dan. Son
// de Torre, con borradores; las misiones de cada logro son las que él escribe, o las de su
// página de logro.
export const DofusGuides: CollectionConfig = {
  slug: 'dofus-guides',
  labels: { singular: 'Guía de Dofus', plural: 'Guías de Dofus' },
  admin: {
    useAsTitle: 'name',
    group: panelStrings.groups.content,
    hideAPIURL: true,
    defaultColumns: ['name', 'order', 'state', '_status', 'updatedAt'],
    listSearchableFields: ['name', 'slug', 'aliases'],
    // La página pública en el panel, borrador incluido, como las guías y los logros.
    ...pagePreview,
  },
  access: {
    read: readPublishedOrAll,
    create: isPanelUser,
    update: isPanelUser,
    // Lo importado solo lo borra un administrador (docs/research/backlog.md, A-15).
    delete: adminOrNotImported('importSnapshot'),
  },
  versions: { drafts: true, maxPerDoc: 50 },
  defaultSort: 'order',
  hooks: {
    beforeValidate: [rejectSharedSlug('dofus-guides')],
    // Borradores incluidos: es barato y cubre despublicar.
    beforeChange: [
      trackSlugMove('dofus-guides'),
      trackContentDate('dofus-guides'),
      dofusGuidesRevalidation.beforeChange,
    ],
    afterChange: [dofusGuidesRevalidation.afterChange, applySlugMove('dofus-guides')],
    // No se borra una guía de Dofus que enlaza una checklist (A-17).
    beforeDelete: [refuseReferencedDelete('dofus-guides')],
    afterDelete: [dofusGuidesRevalidation.afterDelete],
  },
  fields: withPublishStatus([
    {
      // La tarjeta de arriba: qué es y dónde se ve en la web. No guarda nada.
      name: 'context',
      label: s.context.label,
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '/components/admin/DocContext#DocContext',
            clientProps: { kind: s.context.kind, shows: s.context.shows },
          },
        },
      },
    },
    {
      name: 'dofus',
      label: 'Dofus de DofusDB',
      type: 'relationship',
      relationTo: 'items',
      unique: true,
      access: lockedOnceSet('dofus'),
      admin: { description: `${s.dofusDescription} ${panelStrings.locks.dofusDb}` },
    },
    {
      name: 'name',
      label: 'Nombre',
      type: 'text',
      required: true,
      localized: true,
      admin: { description: s.nameDescription },
    },
    stateField,
    // Pestañas sin nombre: solo ordenan el formulario; los datos se guardan igual (A-22).
    {
      type: 'tabs',
      tabs: [
        {
          label: s.tabs.content,
          admin: { description: s.tabHelp.content },
          fields: [
            richText('intro', s.introLabel, s.introDescription),
            {
              name: 'parts',
              label: s.partsLabel,
              labels: { singular: 'Parte', plural: 'Partes' },
              type: 'blocks',
              admin: { description: s.partsDescription, initCollapsed: true },
              blocks: [
                AchievementPartBlock,
                MetalogroPartBlock,
                QuestsPartBlock,
                QuestPartBlock,
                NotePartBlock,
              ],
            },
            {
              name: 'body',
              label: 'Paso a paso',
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
            richText('outro', s.outroLabel, s.outroDescription),
          ],
        },
        {
          label: s.tabs.facts,
          admin: { description: s.tabHelp.facts },
          fields: [
            {
              // La tarjeta del índice tal como queda con lo que escribes aquí. No guarda nada.
              name: 'cardPreview',
              label: s.preview.label,
              type: 'ui',
              admin: {
                components: { Field: '/components/dofus-admin/DofusCardPreview#DofusCardPreview' },
              },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'level',
                  label: 'Nivel',
                  type: 'number',
                  min: 1,
                  admin: { description: s.levelDescription },
                },
                {
                  name: 'tag',
                  label: 'Etiqueta',
                  type: 'select',
                  options: (['primordial', 'event'] as const).map((value) => ({
                    value,
                    label: dofusGuideStrings.tags[value],
                  })),
                  admin: { description: s.tagDescription },
                },
                {
                  name: 'color',
                  label: 'Color',
                  type: 'text',
                  validate: validateColor,
                  admin: {
                    description: s.colorDescription,
                    className: 'ta-color',
                    // El campo de texto de Payload con un selector de color delante (A-22).
                    components: {
                      Field: '/components/admin/ColorField#ColorField',
                      beforeInput: ['/components/admin/ColorField#ColorSwatch'],
                    },
                  },
                },
              ],
            },
            {
              // Gana a la imagen del objeto Dofus (src/lib/dofus-guides/egg.ts).
              name: 'egg',
              label: 'Huevo',
              type: 'upload',
              relationTo: 'media',
              admin: { description: s.eggDescription },
            },
            {
              name: 'aliases',
              label: 'Otros nombres',
              type: 'text',
              localized: true,
              admin: { description: s.aliasesDescription },
            },
            richText('prerequisites', 'Prerrequisitos'),
            richText('rewards', 'Recompensas'),
            {
              name: 'checklist',
              label: 'Checklist',
              type: 'group',
              admin: { description: s.checklistDescription },
              fields: [
                { name: 'name', label: 'Nombre', type: 'text', localized: true },
                { name: 'url', label: 'Enlace', type: 'text', validate: validateOptionalUrl },
              ],
            },
            {
              name: 'video',
              label: 'Vídeo',
              type: 'text',
              validate: validateOptionalVideoUrl,
              admin: {
                description: s.videoDescription,
                // Valida en el navegador: el mensaje sale bajo el campo antes de guardar.
                components: {
                  Field: '/components/admin/ValidatedTextField#OptionalVideoUrlField',
                },
              },
            },
            {
              name: 'videoPoster',
              label: 'Portada del vídeo',
              type: 'upload',
              relationTo: 'media',
              admin: { description: s.videoPosterDescription },
            },
          ],
        },
        {
          label: s.tabs.needs,
          admin: { description: s.tabHelp.needs },
          fields: [
            {
              name: 'needs',
              label: 'Necesitarás',
              type: 'group',
              admin: { description: s.needsDescription },
              fields: [
                {
                  name: 'title',
                  label: 'Título',
                  type: 'text',
                  localized: true,
                  admin: { description: s.needsTitleDescription },
                },
                {
                  name: 'note',
                  label: s.needsNoteLabel,
                  type: 'text',
                  localized: true,
                  admin: { description: s.needsNoteDescription },
                },
                {
                  name: 'groups',
                  label: 'Grupos',
                  labels: { singular: 'Grupo', plural: 'Grupos' },
                  type: 'array',
                  admin: { components: rowLabel('NeedGroupLabel') },
                  fields: [
                    {
                      // De la lista fija: lo que Torre añade sale ordenado como lo importado.
                      name: 'name',
                      label: 'Grupo',
                      type: 'select',
                      required: true,
                      options: needGroupOptions,
                      enumName: 'enum_dofus_guides_needs_group',
                      admin: { description: s.needGroupDescription },
                    },
                    {
                      name: 'subtitle',
                      label: 'Subtítulo',
                      type: 'text',
                      localized: true,
                      admin: { description: s.needGroupSubtitleDescription },
                    },
                    {
                      name: 'rows',
                      label: 'Filas',
                      labels: { singular: 'Fila', plural: 'Filas' },
                      type: 'blocks',
                      blocks: [NeedItemBlock, NeedNoteBlock],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: s.tabs.settings,
          admin: { description: s.tabHelp.settings },
          // El orden es obligatorio: a la vista. Lo de la web antigua, plegado.
          fields: [orderField, foldTechnical(s.technicalDetail, [originalUrlField])],
        },
      ],
    },
    slugField,
    {
      // Lo último que escribió la importación en cada campo: al repetirla, un campo que ya no
      // coincide lo cambió Torre y no se toca (scripts/import/dofus-guides/load.ts).
      name: 'importSnapshot',
      type: 'json',
      access: importMarkerAccess,
      hooks: { beforeDuplicate: [clearOnDuplicate] },
      admin: { hidden: true },
    },
    // «Actualizado el»: cuándo publicó Torre un cambio del contenido (D-03).
    contentDateField,
  ]),
}
