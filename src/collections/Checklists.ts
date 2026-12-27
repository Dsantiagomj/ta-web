import type { CollectionBeforeValidateHook, Condition, Field, NumberField } from 'payload'

import { checklistPosterProgressEndpoint } from '../endpoints/checklist-poster-progress'
import { stepGuideNeedsEndpoint } from '../endpoints/step-guide-needs'
import { validateColor } from '../lib/dofus-guides/color'
import { checklistStrings } from '../lib/checklists/strings'
import { assignStepIds, type StepIdentity } from '../lib/checklists/step-ids'
import { stateField } from './achievement-fields'
import { foldTechnical, placeInTabs } from './field-tabs'
import {
  validateClosedSteps,
  validateNeedItem,
  validateNeedPrerequisite,
  validateSegmentQuest,
  validateStepRef,
  validateStepRefs,
  validateStopObjective,
} from './checklist-rules'
import { adminOrNotImported, lockedOnceSet } from './editorial-access'
import { keepSavedValue, LOCKED_ONCE_SAVED_FIELD, rememberRowsWithoutId } from './locked-once-saved'
import { validateOptionalUrl } from './Media'
import { validateSlug } from './QuestGuides'
import { importSnapshotField, publishedCollection } from './published-collection'
import { checklistsRevalidation } from './revalidate-guides'
import { rowLabel } from './row-label'
import { SLUG_LABEL, slugAdmin } from './slug-field'
import { panelStrings } from '../lib/admin/strings'
import { itemPickerComponents } from '../lib/admin/item-picker'
import { pagePreview } from '../lib/admin/live-preview'

const s = checklistStrings.admin
const ui = checklistStrings.panel
const rows = panelStrings.rowLabels

type SiblingData = { kind?: unknown; mode?: unknown } | undefined
const isKind = (kind: string) => (_: unknown, siblingData: SiblingData) =>
  siblingData?.kind === kind
const someQuests = (_: unknown, siblingData: SiblingData) =>
  siblingData?.mode === 'some' || siblingData?.mode === 'upto'

const SEGMENT_KINDS = ['plain', 'stop', 'resolve', 'note', 'tip', 'must', 'includes'] as const

const steps = (value: unknown): StepIdentity[] =>
  Array.isArray(value) ? (value as StepIdentity[]) : []

/**
 * Cada paso recibe su stepId antes de validar, para que los tramos «aquí se resuelve» y las
 * misiones opcionales puedan apuntar a él. Se conserva al editar, reordenar o reimportar
 * (src/lib/checklists/step-ids.ts).
 */
const keepStepIds: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (!data || !Array.isArray(data.steps)) return data
  return { ...data, steps: assignStepIds(steps(data.steps), steps(originalDoc?.steps)) }
}

const localizedText = (name: string, label: string, description?: string): Field => ({
  name,
  label,
  type: 'text',
  localized: true,
  ...(description ? { admin: { description } } : {}),
})

// Una parada: la misión que se deja a medias, su objetivo y sus opciones. La lleva el tramo
// «detente aquí» y cada una de sus «más paradas».
type PointAdmin = { description: string; condition?: Condition }

// Los selectores del panel (A-19): pasos por su nombre y objetivos por su texto.
const STEP_REF_FIELD = '/components/admin/StepRefField#StepRefField'
const STOP_OBJECTIVE_FIELD = '/components/admin/StopObjectiveField#StopObjectiveField'
const SEGMENT_KIND_HELP = '/components/checklist-admin/SegmentKindHelp#SegmentKindHelp'
const STEP_PREVIEW = '/components/checklist-admin/StepPreview#StepPreview'
const STEP_GUIDE_NEEDS = '/components/checklist-admin/StepGuideNeeds#StepGuideNeeds'
const CARD_PREVIEW = '/components/checklist-admin/CardPreview#CardPreview'
const NPC_SLIDER = '/components/checklist-admin/NpcSlider#NpcSlider'
const OPTION_CARDS = '/components/admin/OptionCards#OptionCards'
const stopPointFields = (
  admin: (description: string) => PointAdmin,
  questValidate?: typeof validateSegmentQuest,
): Field[] => [
  {
    name: 'quest',
    label: 'Misión',
    type: 'relationship',
    relationTo: 'quests',
    ...(questValidate && { validate: questValidate }),
    admin: admin(s.segmentQuestDescription),
  },
  {
    name: 'stopObjective',
    label: 'Parar antes del objetivo',
    type: 'number',
    validate: validateStopObjective,
    // Se elige por su texto entre los de la misión (A-19); se guarda su índice desde 0.
    admin: { ...admin(s.stopObjectiveDescription), components: { Field: STOP_OBJECTIVE_FIELD } },
  },
  {
    // Sin valor por defecto: sin marcar se guarda vacío, como lo deja la importación.
    name: 'later',
    label: 'La termina un paso posterior',
    type: 'checkbox',
    admin: admin(s.stopLaterDescription),
  },
  {
    name: 'line',
    label: 'Texto en la misión',
    type: 'text',
    localized: true,
    admin: admin(s.stopLineDescription),
  },
  {
    name: 'resumeLine',
    label: 'Texto al resolverse',
    type: 'text',
    localized: true,
    admin: admin(s.stopResumeLineDescription),
  },
]

// El texto de Torre en tramos, en su orden: normal, «detente aquí» (deja una misión a medias
// en un objetivo), «aquí se resuelve» (termina las que otros pasos dejaron a medias) o un aviso
// de la guía (nota, consejo, lo que hay que hacer, lo que incluye el paso).
const onStop = (description: string): PointAdmin => ({
  condition: isKind('stop') as Condition,
  description,
})
const segmentFields: Field[] = [
  {
    name: 'kind',
    label: 'Tipo',
    type: 'select',
    required: true,
    defaultValue: 'plain',
    options: SEGMENT_KINDS.map((value) => ({
      value,
      label: checklistStrings.segmentKinds[value],
    })),
    // Bajo el select: qué hace el tipo elegido y cómo se llamaba antes.
    admin: { components: { Description: SEGMENT_KIND_HELP } },
  },
  { name: 'text', label: 'Texto', type: 'textarea', required: true, localized: true },
  {
    // Las misiones de Torre que no están en DofusDB («Hablar con el dios Xelor») solo tienen
    // su guía: el tramo la enlaza, sin fila de misión ni progreso propio.
    name: 'guide',
    label: 'Guía de misión',
    type: 'relationship',
    relationTo: 'quest-guides',
    admin: { description: s.segmentGuideDescription },
  },
  ...stopPointFields(onStop),
  {
    name: 'more',
    label: 'Más paradas',
    labels: { singular: 'Parada', plural: 'Paradas' },
    type: 'array',
    // Con el nombre por defecto, las claves foráneas de su tabla de versiones pasan de los 63
    // caracteres de Postgres.
    dbName: 'checklists_seg_more',
    admin: onStop(s.stopMoreDescription),
    fields: stopPointFields((description) => ({ description }), validateSegmentQuest),
  },
  {
    name: 'closes',
    label: 'Pasos que termina',
    type: 'text',
    hasMany: true,
    validate: validateClosedSteps,
    admin: {
      condition: isKind('resolve'),
      description: s.closesDescription,
      components: { Field: STEP_REF_FIELD },
    },
  },
]

// La clave del progreso del paso (AGENTS.md, Members and progress). Se ve para poder
// copiarla en «Pasos que termina», pero solo la escribe keepStepIds. Va al final del paso,
// en un desplegable cerrado: el desplegable solo lo coloca en el panel, no cambia la base.
const technicalFields: Field = {
  type: 'collapsible',
  label: panelStrings.technical.label,
  admin: { initCollapsed: true },
  fields: [
    {
      name: 'stepId',
      label: 'Identificador',
      type: 'text',
      index: true,
      // Nace con la fila: un paso recién añadido se puede elegir en «Pasos que termina» sin
      // guardar antes. keepStepIds lo conserva si ningún otro paso lo tiene (un duplicado no).
      defaultValue: () => globalThis.crypto.randomUUID(),
      admin: {
        readOnly: true,
        components: {
          Description: {
            path: '/components/admin/CopyValueDescription#CopyValueDescription',
            clientProps: { help: s.stepIdDescription, what: s.stepIdCopyLabel },
          },
        },
      },
    },
  ],
}

const needQuantity = (field: Partial<NumberField>): Field =>
  ({ name: 'quantity', label: 'Cantidad', type: 'number', min: 1, ...field }) as Field

const needItem = (quantity: Field): Field[] => [
  {
    name: 'item',
    label: 'Objeto',
    type: 'relationship',
    relationTo: 'items',
    validate: validateNeedItem,
    admin: { description: s.needItemDescription, components: itemPickerComponents },
  },
  localizedText('label', 'Texto', s.needLabelDescription),
  quantity,
]
const needItemFields = needItem(needQuantity({ required: true, defaultValue: 1 }))

/**
 * Una lista de «Necesitarás»: la de un paso o la de los prerrequisitos. Cada fila es un objeto
 * del juego o un texto, con sus otras opciones, su grupo y si cuenta en los totales.
 */
function needsField(
  name: string,
  {
    description,
    dbName,
    item = needItemFields,
    questsDescription = s.needQuestsDescription,
    extra = [],
  }: {
    description?: string
    dbName?: string
    item?: Field[]
    questsDescription?: string
    extra?: Field[]
  },
): Field {
  return {
    name,
    label: 'Necesitarás',
    labels: { singular: 'Objeto', plural: 'Objetos' },
    type: 'array',
    ...(dbName && { dbName }),
    admin: {
      initCollapsed: true,
      ...(description && { description }),
      components: rowLabel('RelationRowLabel', {
        singular: rows.need,
        textField: 'label',
        relationField: 'item',
        relationTo: 'items',
      }),
    },
    fields: [
      ...item,
      {
        name: 'alternatives',
        label: 'O también',
        labels: { singular: 'Opción', plural: 'Opciones' },
        type: 'array',
        dbName: `${dbName ?? 'checklists_need'}_alts`,
        admin: { initCollapsed: true, description: s.needAlternativesDescription },
        fields: needItemFields,
      },
      localizedText('note', 'Nota'),
      {
        name: 'category',
        label: 'Grupo',
        type: 'select',
        options: (
          ['resources', 'consumables', 'equipment', 'souls', 'creatures', 'cosmetics'] as const
        ).map((value) => ({ value, label: checklistStrings.needCategories[value] })),
        // Sin grupo, la fila sale en «Otros»: una fila nueva empieza en el más común.
        defaultValue: 'resources',
        admin: { description: s.needCategoryDescription },
      },
      localizedText('group', 'Apartado', s.needGroupDescription),
      {
        name: 'countsInTotal',
        label: 'Cuenta en los totales',
        type: 'checkbox',
        defaultValue: true,
        admin: { description: s.needCountsInTotalDescription },
      },
      {
        // Sin valor por defecto, como «La termina un paso posterior».
        name: 'reusable',
        label: 'Se conserva',
        type: 'checkbox',
        admin: { description: s.needReusableDescription },
      },
      ...extra,
      {
        name: 'quests',
        label: 'Para las misiones',
        type: 'relationship',
        relationTo: 'quests',
        hasMany: true,
        admin: { description: questsDescription },
      },
    ],
  }
}

const stepFieldList: Field[] = [
  {
    // El número del paso en la checklist antigua: la migración del progreso guardado.
    name: 'legacyNumber',
    type: 'number',
    admin: { hidden: true },
  },
  {
    name: 'segments',
    label: 'Texto',
    labels: { singular: 'Tramo', plural: 'Tramos' },
    type: 'array',
    admin: {
      description: s.segmentsDescription,
      initCollapsed: true,
      components: rowLabel('SegmentLabel'),
    },
    fields: segmentFields,
  },
  {
    // Explica la pestaña una vez, en lugar de repetirlo en cada campo.
    name: 'relationNote',
    type: 'ui',
    admin: {
      components: {
        Field: {
          path: '/components/admin/PanelNote#PanelNote',
          clientProps: { title: ui.relationNote.title, text: ui.relationNote.text },
        },
      },
    },
  },
  {
    name: 'closes',
    label: 'También termina',
    type: 'text',
    hasMany: true,
    validate: validateStepRefs,
    admin: { description: s.stepClosesDescription, components: { Field: STEP_REF_FIELD } },
  },
  {
    name: 'updates',
    label: 'Avanza los pasos',
    type: 'text',
    hasMany: true,
    validate: validateStepRefs,
    admin: { description: s.stepUpdatesDescription, components: { Field: STEP_REF_FIELD } },
  },
  {
    name: 'note',
    label: 'Nota',
    type: 'richText',
    localized: true,
    admin: { description: s.noteDescription },
  },
  {
    name: 'achievements',
    label: 'Logros',
    labels: { singular: 'Logro', plural: 'Logros' },
    type: 'array',
    // Con el nombre por defecto, la clave foránea de su tabla de versiones pasa de los 63
    // caracteres de Postgres y se truncaría.
    dbName: 'checklists_step_ach',
    admin: {
      components: rowLabel('RelationRowLabel', {
        singular: rows.achievement,
        relationField: 'achievement',
        relationTo: 'achievements',
      }),
    },
    fields: [
      {
        name: 'achievement',
        label: 'Logro',
        type: 'relationship',
        relationTo: 'achievements',
        required: true,
      },
      {
        name: 'mode',
        label: 'Qué se hace',
        type: 'select',
        required: true,
        defaultValue: 'all',
        options: (['all', 'some', 'upto'] as const).map((value) => ({
          value,
          label: checklistStrings.achievementModes[value],
        })),
      },
      {
        name: 'on',
        label: 'Misiones del logro',
        type: 'number',
        hasMany: true,
        min: 1,
        admin: { condition: someQuests, description: s.achievementOnDescription },
      },
    ],
  },
  {
    name: 'quests',
    label: 'Misiones',
    labels: { singular: 'Misión', plural: 'Misiones' },
    type: 'array',
    admin: {
      components: rowLabel('RelationRowLabel', {
        singular: rows.quest,
        relationField: 'quest',
        relationTo: 'quests',
      }),
    },
    fields: [
      {
        name: 'quest',
        label: 'Misión',
        type: 'relationship',
        relationTo: 'quests',
        required: true,
      },
      {
        name: 'kind',
        label: 'Tipo',
        type: 'select',
        required: true,
        defaultValue: 'mandatory',
        options: (['mandatory', 'optional', 'take'] as const).map((value) => ({
          value,
          label: checklistStrings.questKinds[value],
        })),
      },
      localizedText('note', 'Nota', s.questNoteDescription),
      localizedText('label', 'Nombre de la fila', s.questLabelDescription),
      {
        name: 'alternatives',
        label: 'O cualquiera de estas',
        type: 'relationship',
        relationTo: 'quests',
        hasMany: true,
        admin: { description: s.questAlternativesDescription },
      },
      {
        name: 'optionalDoneBy',
        label: 'La termina el paso',
        type: 'text',
        validate: validateStepRef,
        admin: {
          condition: isKind('optional'),
          description: s.optionalDoneByDescription,
          components: { Field: STEP_REF_FIELD },
        },
      },
    ],
  },
  {
    // Lo que sale solo en «Necesitarás», a la vista encima de las excepciones.
    name: 'guideNeeds',
    type: 'ui',
    admin: { components: { Field: STEP_GUIDE_NEEDS } },
  },
  // Lo que piden las guías de las misiones no se guarda aquí: se lee de ellas al pintar la página
  // (src/lib/checklists/guide-needs.ts). Estas filas son las excepciones del paso.
  needsField('needs', {
    description: s.stepNeedsDescription,
    questsDescription: s.stepNeedQuestsDescription,
    item: needItem(needQuantity({ admin: { description: s.needQuantityDescription } })),
    extra: [
      {
        name: 'hidden',
        label: 'No mostrar',
        type: 'checkbox',
        admin: { description: s.needHiddenDescription },
      },
    ],
  }),
  {
    name: 'figure',
    label: 'Figura',
    type: 'group',
    admin: { description: s.figureDescription },
    fields: [
      { name: 'npc', label: 'PNJ', type: 'relationship', relationTo: 'npcs' },
      { name: 'image', label: 'Imagen', type: 'upload', relationTo: 'media' },
      localizedText('name', 'Nombre', s.figureNameDescription),
      localizedText('role', 'Papel', s.figureRoleDescription),
    ],
  },
  {
    name: 'bosses',
    label: 'Jefes',
    type: 'relationship',
    relationTo: 'monsters',
    hasMany: true,
    admin: { description: s.bossesDescription },
  },
  {
    // Las almas del Ocre que se capturan en el paso (src/lib/checklists/soul-stones.ts). A mano y
    // no deducidas de «Jefes»: muchos pasos nombran una mazmorra que se pasa en otro.
    // Sin migración: Payload guarda los campos de varios monstruos en checklists_rels.monsters_id,
    // que existe por «Jefes» (20261113_151549_checklists) y los separa por su `path`;
    // `payload migrate:create` no genera nada.
    name: 'captures',
    label: 'Almas para el Ocre',
    type: 'relationship',
    relationTo: 'monsters',
    hasMany: true,
    admin: { description: s.capturesDescription },
  },
  {
    // Los Dofus que se consiguen en el paso: el camino de Dofus de la checklist (el rush da
    // 26, el 190 dos).
    name: 'dofus',
    label: 'Dofus que da',
    type: 'relationship',
    relationTo: 'dofus-guides',
    hasMany: true,
    admin: { description: s.stepDofusDescription },
  },
  {
    name: 'icon',
    label: 'Icono',
    type: 'upload',
    relationTo: 'media',
    admin: { description: s.iconDescription },
  },
  {
    name: 'banner',
    label: 'Banner',
    type: 'upload',
    relationTo: 'media',
    admin: { description: s.bannerDescription },
  },
  localizedText('title', 'Título del paso', s.stepTitleDescription),
  localizedText('zone', 'Zona', s.zoneDescription),
  {
    // El tramo que abre el paso en la lista («Nivel 1 a 20 · Incarnam»): va en el paso, así que
    // se mueve con él al reordenar. Vacío: el paso sigue en el tramo del anterior.
    name: 'section',
    label: 'Empieza un tramo',
    type: 'group',
    admin: { description: s.sectionDescription },
    fields: [
      localizedText('title', 'Título del tramo', s.sectionTitleDescription),
      {
        name: 'intro',
        label: 'Entrada del tramo',
        type: 'textarea',
        localized: true,
        admin: { description: s.sectionIntroDescription },
      },
    ],
  },
]

const tabsOf = panelStrings.stepTabs
const [legacyNumber, ...visibleStepFields] = stepFieldList

// Un paso abierto pasaba de los 4 000 px (A-18): sus campos van en pestañas, que solo los
// colocan (no tienen nombre, así que no cambian lo guardado), y los datos técnicos al final.
// placeInTabs para si un campo del paso se queda sin pestaña.
const stepFields: Field[] = [
  legacyNumber,
  {
    // «Así se verá» del paso abierto, sobre sus pestañas: lee el formulario y no guarda nada.
    name: 'preview',
    type: 'ui',
    admin: { components: { Field: STEP_PREVIEW } },
  },
  placeInTabs(visibleStepFields, [
    { label: tabsOf.text, names: ['title', 'section', 'zone', 'segments', 'note'] },
    { label: tabsOf.quests, names: ['quests', 'achievements', 'bosses', 'captures', 'dofus'] },
    { label: tabsOf.needs, names: ['guideNeeds', 'needs'] },
    {
      label: ui.stepRelationTab,
      description: ui.stepRelationDescription,
      names: ['relationNote', 'closes', 'updates'],
    },
    { label: tabsOf.images, names: ['banner', 'icon', 'figure'] },
  ]),
  technicalFields,
]

// Lo que va en «Datos técnicos» de Ajustes: la dirección, el orden y el enlace antiguo.
const TECHNICAL_NAMES = ['legacyHref']

// Obligatorios y sin relleno automático: a la vista al crear una checklist, el nombre arriba de
// las pestañas y la dirección en la barra lateral, nunca plegados en otra pestaña.
const ALWAYS_VISIBLE = ['name', 'slug']

/**
 * Las cuatro pestañas del documento (S4): Pasos, Antes de empezar, Tarjeta del índice y Ajustes.
 * Lo técnico de Ajustes va en un desplegable cerrado al final. Solo coloca campos en el panel:
 * ninguna pestaña ni desplegable tiene nombre, así que lo guardado no cambia.
 */
function documentTabs(fields: Field[]): Field[] {
  const { tabs } = ui
  const named = (name: string) => fields.find((field) => 'name' in field && field.name === name)!
  const inTabs = fields.filter((field) => !('name' in field && ALWAYS_VISIBLE.includes(field.name)))
  const placed = placeInTabs(inTabs, [
    {
      label: tabs.steps.label,
      description: tabs.steps.description,
      names: ['stepOutline', 'steps', 'completedBy'],
    },
    {
      label: tabs.prerequisites.label,
      description: tabs.prerequisites.description,
      names: ['prerequisites'],
    },
    { label: tabs.card.label, description: tabs.card.description, names: ['card'] },
    {
      label: tabs.settings.label,
      description: tabs.settings.description,
      names: [
        'description',
        'dofusGuide',
        'kind',
        'ambience',
        'soulsQuest',
        'soulOverrides',
        'order',
        ...TECHNICAL_NAMES,
      ],
    },
  ])
  const settings = placed.tabs[3]!
  const isTechnical = (field: Field) => 'name' in field && TECHNICAL_NAMES.includes(field.name)
  settings.fields = [
    ...settings.fields.filter((field) => !isTechnical(field)),
    foldTechnical(ui.settingsTechnical, TECHNICAL_NAMES.map(named)),
  ]
  return [named('name'), placed, named('slug')]
}

/**
 * Un porcentaje del encuadre del PNJ como deslizador: el mismo campo numérico, con los mismos
 * límites, y lo de siempre cuando está vacío (checklists-index.css).
 */
function npcSlider(name: 'npcHeight' | 'npcRight' | 'npcTop', min: number, max: number): Field {
  const slider = ui.npcSliders[name]
  return {
    name,
    label: slider.label,
    type: 'number',
    min,
    max,
    admin: {
      description: slider.help,
      components: { Field: { path: NPC_SLIDER, clientProps: { fallback: slider.fallback } } },
    },
  }
}

// Las checklists de Torre: los pasos de cada Dofus, en su orden. Son de Torre, con
// borradores; el progreso de cada persona va por el stepId de cada paso.
export const Checklists = publishedCollection({
  slug: 'checklists',
  labels: { singular: 'Checklist', plural: 'Checklists' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'order', 'state', '_status', 'updatedAt'],
    listSearchableFields: ['name', 'slug'],
    // La vista previa abre la página de la checklist con el último borrador (/vista-previa).
    ...pagePreview,
  },
  endpoints: [checklistPosterProgressEndpoint, stepGuideNeedsEndpoint],
  // Lo importado solo lo borra un administrador (docs/research/backlog.md, A-15).
  canDelete: adminOrNotImported('importSnapshot'),
  // Una copia se llevaría los stepId de sus pasos: dos checklists compartirían progreso.
  disableDuplicate: true,
  defaultSort: 'order',
  // Las filas de prerrequisitos que llegan sin id no cambian una clave guardada (A-23).
  beforeOperation: [rememberRowsWithoutId('prerequisites.groups.rows')],
  afterSlugCheck: [keepStepIds],
  revalidation: checklistsRevalidation,
  fields: [
    {
      // La tarjeta de arriba: qué es el documento y dónde se ve (S2).
      name: 'context',
      label: ui.context.label,
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '/components/admin/DocContext#DocContext',
            clientProps: { kind: ui.context.kind, shows: ui.context.shows },
          },
        },
      },
    },
    // El formulario por pestañas, con nombres de lo que ve quien lo lee. No tienen nombre: no
    // cambian lo guardado. placeInTabs para si un campo se queda sin pestaña.
    ...documentTabs([
      {
        name: 'name',
        label: 'Nombre',
        type: 'text',
        required: true,
        localized: true,
        admin: { description: s.nameDescription },
      },
      {
        // Sin traducir: la URL es la misma en todos los idiomas. Comparte /<slug> con las guías.
        name: 'slug',
        label: SLUG_LABEL,
        type: 'text',
        required: true,
        unique: true,
        index: true,
        validate: validateSlug,
        admin: slugAdmin(s.slugDescription),
      },
      {
        // Una checklist de pasos (una guía) o de almas (el Ocre): las almas salen de la misión.
        name: 'kind',
        label: 'Tipo de checklist',
        type: 'select',
        // Vacío es una de pasos: lo que ya había no cambia.
        defaultValue: 'steps',
        options: (['steps', 'souls'] as const).map((value) => ({
          value,
          label: checklistStrings.kinds[value],
        })),
        admin: {
          description: s.kindDescription,
          components: {
            Field: {
              path: OPTION_CARDS,
              clientProps: { cards: ui.kindCards },
            },
          },
        },
      },
      {
        // Sustituye al reparto por el id antiguo (hielos nieva, silvestre tiene luciérnagas).
        name: 'ambience',
        label: 'Ambiente',
        type: 'select',
        defaultValue: 'egg',
        options: (['egg', 'snow', 'forest', 'theme'] as const).map((value) => ({
          value,
          label: checklistStrings.ambiences[value],
        })),
        admin: {
          description: s.ambienceDescription,
          components: {
            Field: {
              path: OPTION_CARDS,
              clientProps: { cards: ui.ambienceCards },
            },
          },
        },
      },
      {
        name: 'soulsQuest',
        label: 'Misión de las almas',
        type: 'relationship',
        relationTo: 'quests',
        admin: {
          condition: (data) => data?.kind === 'souls',
          description: s.soulsQuestDescription,
        },
      },
      {
        // Lo propio de un alma en esta lista (src/lib/checklists/souls.ts). Su nombre, nivel e
        // imagen van en la corrección del monstruo, para que valga en toda la web.
        name: 'soulOverrides',
        label: 'Almas corregidas',
        labels: { singular: 'Alma', plural: 'Almas' },
        type: 'array',
        admin: {
          condition: (data) => data?.kind === 'souls',
          description: s.soulOverridesDescription,
          initCollapsed: true,
          components: rowLabel('RelationRowLabel', {
            singular: panelStrings.rowLabels.soul,
            relationField: 'monster',
            relationTo: 'monsters',
          }),
        },
        fields: [
          {
            name: 'monster',
            label: 'Monstruo',
            type: 'relationship',
            relationTo: 'monsters',
            required: true,
          },
          { name: 'dungeon', label: 'Mazmorra', type: 'text', localized: true },
          { name: 'zone', label: 'Subzona', type: 'text', localized: true },
          { name: 'region', label: 'Región', type: 'text', localized: true },
          { name: 'hidden', label: 'Ocultar en esta lista', type: 'checkbox' },
        ],
      },
      {
        name: 'legacyHref',
        label: 'Enlace en Squarespace',
        type: 'text',
        validate: validateOptionalUrl,
        admin: {
          condition: (data) => data?.state === 'preparing',
          description: s.legacyHrefDescription,
        },
      },
      {
        name: 'order',
        label: 'Orden',
        type: 'number',
        required: true,
        access: lockedOnceSet('order'),
        admin: {
          description: `${s.orderDescription} ${panelStrings.locks.order}`,
        },
      },
      {
        name: 'description',
        label: 'Descripción',
        type: 'textarea',
        localized: true,
        admin: { description: s.descriptionDescription },
      },
      {
        name: 'dofusGuide',
        label: 'Guía del Dofus',
        type: 'relationship',
        relationTo: 'dofus-guides',
        admin: { description: s.dofusGuideDescription },
      },
      {
        // La tarjeta del índice /checklists (DESIGN.md, Checklists index). El encuadre va en % de
        // la tarjeta; lo que se deja vacío toma el de siempre (checklists-index.css).
        name: 'card',
        label: 'Tarjeta del índice',
        type: 'group',
        admin: { description: s.card.description },
        fields: [
          {
            name: 'scene',
            label: 'Escena',
            type: 'upload',
            relationTo: 'media',
            admin: { description: s.card.scene },
          },
          {
            name: 'npc',
            label: 'PNJ',
            type: 'upload',
            relationTo: 'media',
            admin: { description: s.card.npc },
          },
          {
            // La tarjeta como quedará, con el encuadre de los deslizadores de debajo.
            name: 'preview',
            type: 'ui',
            admin: { components: { Field: CARD_PREVIEW } },
          },
          npcSlider('npcHeight', 20, 120),
          npcSlider('npcRight', -80, 40),
          npcSlider('npcTop', -20, 60),
          {
            name: 'color',
            label: 'Color',
            type: 'text',
            validate: validateColor,
            admin: {
              description: s.card.color,
              className: 'ta-color',
              // El campo de texto de Payload con el selector de color delante, como en las guías
              // de Dofus (A-22).
              components: {
                Field: '/components/admin/ColorField#ColorField',
                beforeInput: ['/components/admin/ColorField#ColorSwatch'],
              },
            },
          },
          {
            name: 'crown',
            label: 'Corona de huevos',
            type: 'relationship',
            relationTo: 'dofus-guides',
            hasMany: true,
            maxRows: 6,
            admin: { description: s.card.crown },
          },
        ],
      },
      {
        name: 'prerequisites',
        label: 'Prerrequisitos',
        type: 'group',
        admin: { description: s.prerequisitesDescription },
        fields: [
          {
            name: 'intro',
            label: 'Introducción',
            type: 'textarea',
            localized: true,
            admin: { description: s.prerequisitesIntroDescription },
          },
          {
            name: 'groups',
            label: 'Grupos',
            labels: { singular: 'Grupo', plural: 'Grupos' },
            type: 'array',
            admin: {
              components: rowLabel('TextRowLabel', { singular: rows.group, field: 'title' }),
            },
            fields: [
              localizedText('title', 'Título'),
              {
                name: 'rows',
                label: 'Filas',
                labels: { singular: 'Fila', plural: 'Filas' },
                type: 'array',
                admin: {
                  components: rowLabel('TextRowLabel', { singular: rows.row, field: 'text' }),
                },
                fields: [
                  {
                    name: 'key',
                    label: 'Clave',
                    type: 'text',
                    required: true,
                    // Se escribe al crear la fila y luego no cambia (A-23).
                    hooks: { beforeChange: [keepSavedValue] },
                    admin: {
                      description: s.prerequisiteKeyDescription,
                      components: { Field: LOCKED_ONCE_SAVED_FIELD },
                    },
                  },
                  { name: 'text', label: 'Texto', type: 'text', required: true, localized: true },
                ],
              },
            ],
          },
          {
            name: 'notes',
            label: 'Avisos',
            labels: { singular: 'Aviso', plural: 'Avisos' },
            type: 'array',
            dbName: 'checklists_pre_notes',
            admin: {
              description: s.prerequisiteNotesDescription,
              components: rowLabel('TextRowLabel', { singular: rows.note, field: 'title' }),
            },
            fields: [
              localizedText('title', 'Título'),
              { name: 'text', label: 'Texto', type: 'textarea', required: true, localized: true },
            ],
          },
          needsField('needs', {
            description: s.prerequisiteNeedsDescription,
            dbName: 'checklists_pre_needs',
            extra: [
              {
                name: 'prerequisite',
                label: 'Prerrequisito',
                type: 'text',
                validate: validateNeedPrerequisite,
                admin: { description: s.needPrerequisiteDescription },
              },
            ],
          }),
        ],
      },
      {
        // El esquema que reordena los pasos con botones y con el teclado (A-18).
        name: 'stepOutline',
        label: panelStrings.stepOutline.label,
        type: 'ui',
        admin: { components: { Field: '/components/admin/StepOutline#StepOutline' } },
      },
      {
        name: 'steps',
        label: 'Pasos',
        labels: { singular: 'Paso', plural: 'Pasos' },
        type: 'array',
        admin: {
          description: s.stepsDescription,
          initCollapsed: true,
          components: rowLabel('ChecklistStepLabel'),
        },
        fields: stepFields,
      },
      {
        name: 'completedBy',
        label: 'Misiones que se terminan solas',
        labels: { singular: 'Misión', plural: 'Misiones' },
        type: 'array',
        admin: {
          description: s.completedByDescription,
          initCollapsed: true,
          components: rowLabel('RelationRowLabel', {
            singular: rows.quest,
            relationField: 'quest',
            relationTo: 'quests',
          }),
        },
        fields: [
          {
            name: 'quest',
            label: 'Misión',
            type: 'relationship',
            relationTo: 'quests',
            required: true,
          },
          {
            name: 'by',
            label: 'Se termina al terminar',
            type: 'relationship',
            relationTo: 'quests',
            hasMany: true,
            required: true,
            admin: { description: s.completedByByDescription },
          },
        ],
      },
    ]),
    // El estado y «En la web» se quedan en la barra lateral, a la vista en todas las pestañas.
    { ...stateField, admin: { ...stateField.admin, description: s.stateDescription } },
    {
      // Si «Necesitarás» de los pasos sale de las guías de sus misiones. Las que ya existían van
      // sin él (la migración 20261227_*_needs_from_guides) hasta que sus filas guardadas sean solo
      // las excepciones; una nueva nace con él. Con una función, el valor no pasa a la base: una
      // fila que escriba el código anterior durante el despliegue queda vacía, que es apagado.
      name: 'needsFromGuides',
      type: 'checkbox',
      defaultValue: () => true,
      admin: { hidden: true },
    },
    {
      // Lo que necesita la migración del progreso guardado en la checklist antigua: el
      // prefijo de sus claves, las del checklist clásico, la versión de la guía, la
      // numeración de sus pasos en cada versión y las claves de objetos que cambiaron. Lo
      // escribe la importación.
      name: 'legacy',
      type: 'group',
      admin: { hidden: true },
      fields: [
        { name: 'prefix', type: 'text' },
        { name: 'classicKeys', type: 'json' },
        { name: 'guideVersion', type: 'number' },
        { name: 'previousSteps', type: 'json' },
        // Las claves de objetos que cambiaron en la checklist antigua: vieja → [nueva, pasos].
        { name: 'ownedMoves', type: 'json' },
        // Las filas genéricas antiguas («clase», «alt:…») → la primera de sus misiones.
        { name: 'genericQuests', type: 'json' },
      ],
    },
    // Una checklist no se duplica; si algún día se pudiera, su copia tampoco llevaría la marca.
    importSnapshotField(),
  ],
})
