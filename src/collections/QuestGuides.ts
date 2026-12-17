import type { CollectionBeforeValidateHook, CollectionConfig, Field, FieldHook } from 'payload'

import { CalloutBlock } from '../blocks/CalloutBlock'
import { FightBlock } from '../blocks/FightBlock'
import { ImageBlock } from '../blocks/ImageBlock'
import { RichTextBlock } from '../blocks/RichTextBlock'
import { StepBlock } from '../blocks/StepBlock'
import { TableBlock } from '../blocks/TableBlock'
import { VideoBlock } from '../blocks/VideoBlock'
import { linkedQuestId } from '../lib/guides/autofill'
import { isDungeonNoteIn } from '../lib/guides/need-notes'
import { achievementStrings } from '../lib/achievements/strings'
import { guideStrings } from '../lib/guides/strings'
import { questStepTemplate, withoutEmptySteps } from '../lib/guides/step-template'
import type { FillableField, NotedField } from '../lib/guides/summary'
import { refuseReferencedDelete } from './delete-guard'
import {
  lockedOnceSet,
  adminOrNotImported,
  clearOnDuplicate,
  isPanelUser,
  readPublishedOrAll,
  importMarkerAccess,
} from './editorial-access'
import { originalUrlAdmin, validateOptionalUrl } from './Media'
import { fillFromQuest } from './quest-guide-autofill'
import { questGuidesRevalidation } from './revalidate-guides'
import { rejectSharedSlug } from './root-slug'
import { applySlugMove, trackSlugMove } from './slug-redirects'
import { rowLabel } from './row-label'
import { SLUG_LABEL, slugAdmin } from './slug-field'
import { slugFormatProblem } from '../lib/admin/slug'
import { panelStrings } from '../lib/admin/strings'
import { itemPickerComponents } from '../lib/admin/item-picker'
import { pagePreview, withPublishStatus } from '../lib/admin/live-preview'
import { pageBackgroundField } from './zone-background-field'
import { contentDateField, trackContentDate } from './content-date'

/**
 * Slug plano en ASCII: minúsculas, cifras y guiones sueltos, sin guiones en los extremos.
 * Sin tildes ni eñes, para que la URL no se codifique, y sin chocar con una ruta del
 * sitio (/sistema, /admin…). Devuelve true o el mensaje de error.
 */
export function validateSlug(value: string | null | undefined): true | string {
  if (!value?.trim()) return panelStrings.slug.required
  return slugFormatProblem(value) ?? true
}

type GuideValidationOptions = { data: { quest?: unknown } }

/**
 * Título vacío solo si hay misión: al guardar, fillFromQuest pone su nombre. Sin misión,
 * el panel pide un título con un mensaje claro.
 */
export function validateGuideTitle(
  value: string | null | undefined,
  { data }: GuideValidationOptions,
): true | string {
  if (value?.trim() || linkedQuestId(data?.quest) !== null) return true
  return guideStrings.admin.titleRequired
}

/** Como validateSlug, pero vacío vale si hay misión: el slug sale de ella al guardar. */
export function validateGuideSlug(
  value: string | null | undefined,
  { data }: GuideValidationOptions,
): true | string {
  if (!value && linkedQuestId(data?.quest) !== null) return true
  return validateSlug(value)
}

type PickValidationOptions = { data?: { summary?: { needs?: { notes?: string | null } | null } } }

/**
 * La nota de una mazmorra elegida a mano tiene que ser una nota de mazmorra de Notas, con
 * o sin su cantidad: así se casa con su fila de «Necesitarás en total».
 */
export function validatePickedDungeonNote(
  value: string | null | undefined,
  { data }: PickValidationOptions,
): true | string {
  return isDungeonNoteIn(value, data?.summary?.needs?.notes)
    ? true
    : guideStrings.admin.dungeonPickUnknownNote
}

type PickRow = { id?: string | null; dungeon?: unknown }

/**
 * Quita las filas cuya mazmorra ya estaba vacía en lo guardado: la mazmorra se borró de la
 * base (la clave foránea la deja en null) y la fila ya no elige nada. Una fila nueva sin
 * mazmorra, o una que Torre acaba de vaciar, se queda para que el panel la pida.
 */
export const withoutDeletedDungeons: FieldHook = ({ value, originalDoc }) => {
  if (!Array.isArray(value)) return value
  const stored = (originalDoc?.summary?.needs?.dungeons ?? []) as PickRow[]
  const emptied = new Set(stored.filter((row) => row.dungeon == null).map((row) => row.id))
  return (value as PickRow[]).filter((row) => row.dungeon != null || !emptied.has(row.id))
}

// Cada campo del resumen lleva una nota que lo compara con lo que da DofusDB.
function noteComponent(summaryField: NotedField) {
  return {
    path: '/components/quest-guide-admin/SummaryNote#SummaryNote',
    clientProps: { summaryField },
  }
}

/** Una cifra de las recompensas, con su nota de DofusDB. */
function rewardNumber(name: NotedField, label: string): Field {
  return {
    name,
    label,
    type: 'number',
    min: 0,
    admin: { components: { Description: noteComponent(name) } },
  }
}

function summaryAdmin(summaryField: FillableField) {
  return {
    placeholder: guideStrings.admin.summaryPlaceholder,
    components: { Description: noteComponent(summaryField) },
  }
}

const summaryFields: Field[] = [
  {
    name: 'prerequisites',
    label: 'Prerrequisitos',
    type: 'textarea',
    localized: true,
    admin: summaryAdmin('prerequisites'),
  },
  {
    name: 'needs',
    label: 'Necesitarás',
    type: 'group',
    fields: [
      {
        name: 'items',
        label: 'Objetos',
        labels: { singular: 'Objeto', plural: 'Objetos' },
        type: 'array',
        admin: {
          components: {
            Description: noteComponent('needs'),
            ...rowLabel('RelationRowLabel', {
              singular: panelStrings.rowLabels.need,
              relationField: 'item',
              relationTo: 'items',
            }),
          },
        },
        fields: [
          {
            name: 'item',
            label: 'Objeto',
            type: 'relationship',
            relationTo: 'items',
            required: true,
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
        ],
      },
      {
        name: 'notes',
        label: 'Notas',
        type: 'textarea',
        localized: true,
        admin: { description: guideStrings.admin.needsNotesDescription },
      },
      {
        // La mazmorra que no se adivina por el nombre («Mazmorra Ben Ripata»): gana a la
        // que casa sola (src/lib/achievements/dungeons.ts, dungeonChooser).
        name: 'dungeons',
        label: guideStrings.admin.dungeonPicksLabel,
        labels: { singular: 'Mazmorra', plural: 'Mazmorras' },
        type: 'array',
        admin: {
          description: guideStrings.admin.dungeonPicksDescription,
          // La fila se llama por la nota que resuelve y, sin ella, por su mazmorra.
          components: rowLabel('RelationRowLabel', {
            singular: panelStrings.rowLabels.dungeon,
            textField: 'note',
            relationField: 'dungeon',
            relationTo: 'dungeons',
          }),
        },
        hooks: { beforeValidate: [withoutDeletedDungeons] },
        fields: [
          {
            name: 'note',
            label: 'Nota',
            type: 'text',
            required: true,
            localized: true,
            validate: validatePickedDungeonNote,
          },
          {
            name: 'dungeon',
            label: 'Mazmorra',
            type: 'relationship',
            relationTo: 'dungeons',
            required: true,
          },
        ],
      },
    ],
  },
  {
    // Las recompensas de la cabecera: lo que Torre escribe gana a DofusDB (src/lib/guides/page.ts).
    type: 'collapsible',
    label: 'Recompensas',
    admin: { description: guideStrings.admin.rewardsDescription },
    fields: [
      {
        type: 'row',
        fields: [
          rewardNumber('rewardExperience', 'XP'),
          rewardNumber('rewardExperienceMin', 'XP mínima'),
          rewardNumber('rewardKamas', 'Kamas'),
        ],
      },
      {
        name: 'rewardItems',
        label: 'Objetos',
        labels: { singular: 'Objeto', plural: 'Objetos' },
        type: 'array',
        admin: {
          components: {
            Description: noteComponent('rewardItems'),
            ...rowLabel('RelationRowLabel', {
              singular: panelStrings.rowLabels.need,
              relationField: 'item',
              relationTo: 'items',
            }),
          },
        },
        fields: [
          {
            name: 'item',
            label: 'Objeto',
            type: 'relationship',
            relationTo: 'items',
            required: true,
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
        ],
      },
      {
        // Las misiones de evento dan otra cosa según el nivel: un tramo por fila.
        name: 'rewardLevels',
        label: 'Por nivel',
        labels: { singular: 'Tramo', plural: 'Tramos' },
        type: 'array',
        admin: { components: { Description: noteComponent('rewardLevels') } },
        fields: [
          {
            type: 'row',
            fields: [
              {
                name: 'levelMin',
                label: 'Desde el nivel',
                type: 'number',
                required: true,
                min: 1,
              },
              {
                name: 'levelMax',
                label: 'Hasta el nivel',
                type: 'number',
                required: true,
                min: 1,
              },
              { name: 'experience', label: 'XP', type: 'number', min: 0 },
              { name: 'kamas', label: 'Kamas', type: 'number', min: 0 },
            ],
          },
          {
            name: 'items',
            label: 'Objetos',
            labels: { singular: 'Objeto', plural: 'Objetos' },
            type: 'array',
            // Sin él, los nombres de sus tablas de versiones pasan de los 63 caracteres de Postgres.
            dbName: 'qg_reward_level_items',
            admin: {
              components: rowLabel('RelationRowLabel', {
                singular: panelStrings.rowLabels.need,
                relationField: 'item',
                relationTo: 'items',
              }),
            },
            fields: [
              {
                name: 'item',
                label: 'Objeto',
                type: 'relationship',
                relationTo: 'items',
                required: true,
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
            ],
          },
        ],
      },
      {
        name: 'rewardNotes',
        label: 'Otras recompensas',
        type: 'textarea',
        localized: true,
        admin: { description: guideStrings.admin.rewardNotesDescription },
      },
      {
        // El texto de Squarespace, tal cual: la web lo enseña solo si no hay nada arriba.
        name: 'rewards',
        label: 'Recompensas en texto',
        type: 'textarea',
        localized: true,
        admin: summaryAdmin('rewards'),
      },
    ],
  },
  {
    name: 'startNpc',
    label: 'PNJ de inicio',
    type: 'text',
    localized: true,
    admin: summaryAdmin('startNpc'),
  },
  { name: 'startX', label: 'X de inicio', type: 'number', admin: summaryAdmin('startX') },
  { name: 'startY', label: 'Y de inicio', type: 'number', admin: summaryAdmin('startY') },
  // Lo que DofusDB no da o da mal: el subtítulo de la guía (src/lib/guides/page.ts).
  {
    name: 'zone',
    label: 'Zona',
    type: 'text',
    localized: true,
    admin: { description: guideStrings.admin.zoneDescription },
  },
  {
    name: 'level',
    label: 'Nivel',
    type: 'number',
    min: 1,
    admin: { description: guideStrings.admin.levelDescription },
  },
]

/**
 * Quita los huecos vacíos de la plantilla (src/lib/guides/step-template.ts) en toda escritura
 * que no sea guardar un borrador desde el panel: al publicar, una misión corta no obliga a
 * Torre a borrar los pasos que sobran, y un hueco vacío no tumba la publicación.
 */
export const dropEmptyStepsOnPublish: CollectionBeforeValidateHook = ({ data, req }) => {
  if (!data || !Array.isArray(data.body)) return data
  const draftSave = String(req.query?.draft) === 'true' && data._status !== 'published'
  if (draftSave) return data
  return { ...data, body: withoutEmptySteps(data.body) }
}

export const questGuidesAccess = {
  read: readPublishedOrAll,
  create: isPanelUser,
  update: isPanelUser,
  // Lo importado de Squarespace solo lo borra un administrador (docs/research/backlog.md, A-15).
  delete: adminOrNotImported('originalUrl'),
}

// Guías de misiones de Torre. Se empieza eligiendo la misión de DofusDB: de ella salen el
// título, el slug, el SEO y el resumen, que se guardan en la guía y Torre puede cambiar.
// La importación trae el resumen de Squarespace y DofusDB rellena lo que falte.
export const QuestGuides: CollectionConfig = {
  slug: 'quest-guides',
  labels: { singular: 'Guía de misión', plural: 'Guías de misiones' },
  admin: {
    useAsTitle: 'title',
    group: panelStrings.groups.content,
    hideAPIURL: true,
    defaultColumns: ['title', 'achievementPlace', '_status', 'updatedAt'],
    listSearchableFields: ['title', 'slug'],
    // La página pública en el panel, borrador incluido (src/lib/guides/preview.ts).
    ...pagePreview,
  },
  access: questGuidesAccess,
  versions: { drafts: true, maxPerDoc: 50 },
  hooks: {
    // Primero el slug sale de la misión; luego no puede ser el de un logro o un metalogro.
    beforeValidate: [fillFromQuest, rejectSharedSlug('quest-guides'), dropEmptyStepsOnPublish],
    // Borradores incluidos: es barato y cubre despublicar.
    // La fila publicada se lee después de fijar la fecha de contenido, como se guarda.
    beforeChange: [
      trackSlugMove('quest-guides'),
      trackContentDate('quest-guides'),
      questGuidesRevalidation.beforeChange,
    ],
    afterChange: [questGuidesRevalidation.afterChange, applySlugMove('quest-guides')],
    // No se borra una guía que sale en una guía de Dofus o en un metalogro (A-17).
    beforeDelete: [refuseReferencedDelete('quest-guides')],
    afterDelete: [questGuidesRevalidation.afterDelete],
  },
  fields: withPublishStatus([
    {
      // La tarjeta de arriba (S5): en qué paso y vía de su logro va la misión. No guarda nada.
      name: 'questContext',
      label: guideStrings.admin.context.label,
      type: 'ui',
      admin: {
        components: { Field: '/components/quest-guide-admin/QuestContext#QuestContext' },
      },
    },
    {
      // Una sola misión por guía: es la que rellena el título, el slug, el SEO y el resumen.
      name: 'quest',
      label: 'Misión de DofusDB',
      type: 'relationship',
      relationTo: 'quests',
      access: lockedOnceSet('quest'),
      admin: {
        description: guideStrings.admin.questDescription,
        // Muestra la descripción y rellena el formulario al elegir la misión.
        components: {
          Description: '/components/quest-guide-admin/QuestAutofill#QuestAutofill',
          // «Buscar la misión»: el selector con nivel, zona y logro (S4) y el ?quest= de un logro.
          afterInput: ['/components/quest-guide-admin/QuestPickButton#QuestPickButton'],
        },
      },
    },
    {
      name: 'title',
      label: 'Título',
      type: 'text',
      required: true,
      localized: true,
      validate: validateGuideTitle,
      admin: { description: guideStrings.admin.titleDescription },
    },
    {
      // Sin traducir: la URL es la misma en todos los idiomas.
      name: 'slug',
      label: SLUG_LABEL,
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: validateGuideSlug,
      admin: slugAdmin(guideStrings.admin.slugDescription),
    },
    // Pestañas sin nombre: solo ordenan el formulario; los datos se guardan igual (A-22).
    {
      type: 'tabs',
      tabs: [
        {
          label: guideStrings.admin.tabs.content,
          fields: [
            {
              name: 'body',
              label: 'Contenido',
              labels: { singular: 'Bloque', plural: 'Bloques' },
              type: 'blocks',
              // Una guía nueva trae pasos con su texto y sus dos capturas, listos para pegar.
              defaultValue: questStepTemplate,
              // Payload también pone el valor por defecto al leer una guía sin bloques: así una
              // guía guardada vacía se lee vacía, y la plantilla solo sale al crear una nueva.
              hooks: { afterRead: [({ value }) => value ?? []] },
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
          ],
        },
        {
          label: guideStrings.admin.tabs.summary,
          fields: [
            {
              name: 'summary',
              label: 'Resumen',
              type: 'group',
              admin: { description: guideStrings.admin.summaryDescription },
              fields: summaryFields,
            },
          ],
        },
        {
          label: guideStrings.admin.tabs.seo,
          fields: [
            {
              name: 'seo',
              label: 'SEO',
              type: 'group',
              admin: { description: guideStrings.admin.seoDescription },
              fields: [
                { name: 'metaTitle', label: 'Título SEO', type: 'text', localized: true },
                {
                  name: 'metaDescription',
                  label: 'Descripción SEO',
                  type: 'textarea',
                  localized: true,
                  maxLength: 160,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'originalUrl',
      label: panelStrings.originalUrl.label,
      type: 'text',
      validate: validateOptionalUrl,
      access: importMarkerAccess,
      // La copia es del editor que la hace, no de la importación (A-15).
      hooks: { beforeDuplicate: [clearOnDuplicate] },
      admin: { ...originalUrlAdmin, position: 'sidebar' },
    },
    {
      name: 'changeNote',
      label: guideStrings.admin.changeNote.label,
      type: 'textarea',
      localized: true,
      maxLength: 200,
      hooks: { beforeDuplicate: [clearOnDuplicate] },
      admin: {
        position: 'sidebar',
        description: guideStrings.admin.changeNote.description,
      },
    },
    pageBackgroundField,
    {
      // Lo último que escribió `pnpm import:guides`, campo a campo: al repetirla, un campo que
      // ya no coincide lo cambió Torre y no se toca. La copia es del editor que la hace.
      name: 'importSnapshot',
      type: 'json',
      access: importMarkerAccess,
      hooks: { beforeDuplicate: [clearOnDuplicate] },
      admin: { hidden: true },
    },
    {
      // Columna «Logro» de la lista (S6): logro, paso y vía de la misión. No guarda nada.
      name: 'achievementPlace',
      label: achievementStrings.editor.columns.placeLabel,
      type: 'ui',
      admin: {
        components: { Cell: '/components/admin/list-cells/ListCells#GuidePlaceCell' },
      },
    },
    // «Actualizado el»: cuándo publicó Torre un cambio del contenido (D-03).
    contentDateField,
  ]),
}
