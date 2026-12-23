import { achievementStrings } from '../lib/achievements/strings'
import { validatePaths } from '../lib/achievements/paths'
import type { CollectionConfig } from 'payload'

import { fillAchievementPage } from './achievement-autofill'
import {
  dofusDbFill,
  dofusDbNote,
  linkedNameValidator,
  linkedSlugValidator,
  stateField,
} from './achievement-fields'
import { refuseReferencedDelete } from './delete-guard'
import {
  clearOnDuplicate,
  importMarkerAccess,
  isAdmin,
  isPanelUser,
  lockedOnceSet,
  readPublishedOrAll,
} from './editorial-access'
import { proseEditor } from './prose-editor'
import { achievementPagesRevalidation } from './revalidate-guides'
import { rejectSharedSlug } from './root-slug'
import { applySlugMove, trackSlugMove } from './slug-redirects'
import { rowLabel } from './row-label'
import { SLUG_LABEL, slugAdmin } from './slug-field'
import { panelStrings } from '../lib/admin/strings'
import { itemPickerComponents } from '../lib/admin/item-picker'
import { pagePreview, withPublishStatus } from '../lib/admin/live-preview'
import { pageBackgroundField } from './zone-background-field'
import { contentDateField, trackContentDate } from './content-date'

const note = (field: string) => dofusDbNote('achievement', field)

// Las páginas de logro de Torre: cada una enlaza un logro de DofusDB (o ninguno, si DofusDB no
// lo tiene) y copia lo que la página enseña. Lo vacío se rellena con DofusDB al crearla o al
// cambiar de logro, y con el botón «Rellenar desde DofusDB»; lo escrito no se toca nunca,
// tampoco al refrescar los datos del juego (como las guías con su misión).
export const AchievementPages: CollectionConfig = {
  slug: 'achievement-pages',
  labels: { singular: 'Logro', plural: 'Logros' },
  admin: {
    useAsTitle: 'name',
    group: panelStrings.groups.content,
    hideAPIURL: true,
    defaultColumns: ['name', 'group', 'guideCoverage', 'state', '_status', 'updatedAt'],
    listSearchableFields: ['name', 'slug'],
    // La página pública en el panel, borrador incluido, como las guías.
    ...pagePreview,
  },
  access: {
    read: readPublishedOrAll,
    create: isPanelUser,
    update: isPanelUser,
    // Salen de DofusDB (pnpm data:quests): solo un administrador borra (backlog A-15).
    delete: isAdmin,
  },
  versions: { drafts: true, maxPerDoc: 50 },
  hooks: {
    beforeValidate: [fillAchievementPage, rejectSharedSlug('achievement-pages')],
    // Borradores incluidos: es barato y cubre despublicar.
    beforeChange: [
      trackSlugMove('achievement-pages'),
      trackContentDate('achievement-pages'),
      achievementPagesRevalidation.beforeChange,
    ],
    afterChange: [achievementPagesRevalidation.afterChange, applySlugMove('achievement-pages')],
    // No se borra una página de logro que sale en una guía de Dofus (A-17).
    beforeDelete: [refuseReferencedDelete('achievement-pages')],
    afterDelete: [achievementPagesRevalidation.afterDelete],
  },
  fields: withPublishStatus([
    {
      name: 'achievement',
      label: 'Logro de DofusDB',
      type: 'relationship',
      relationTo: 'achievements',
      // Opcional: un logro que DofusDB no tiene (el metalogro de Krosmoz) se escribe a mano,
      // con su nombre. Dos páginas no enlazan el mismo logro; varias pueden no enlazar ninguno.
      unique: true,
      access: lockedOnceSet('achievement'),
      admin: dofusDbFill(
        'achievement',
        `${achievementStrings.admin.achievementDescription} ${panelStrings.locks.dofusDb}`,
      ),
    },
    {
      name: 'name',
      label: 'Nombre',
      type: 'text',
      required: true,
      localized: true,
      validate: linkedNameValidator('achievement'),
      admin: note('name'),
    },
    {
      // Sin traducir: la URL es la misma en todos los idiomas. Comparte /<slug> con las guías.
      name: 'slug',
      label: SLUG_LABEL,
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: linkedSlugValidator('achievement'),
      admin: slugAdmin(
        'La del logro, la misma que en tu web: la-ocasion-hace-al-ladron. Si ya elegiste el ' +
          'logro de DofusDB, puedes dejarla vacía: al guardar sale del nombre.',
      ),
    },
    stateField,
    pageBackgroundField,
    // Pestañas sin nombre: solo ordenan el formulario; los datos se guardan igual (A-22).
    {
      type: 'tabs',
      tabs: [
        {
          label: achievementStrings.admin.tabs.quests,
          fields: [
            {
              name: 'group',
              label: 'Metalogro',
              type: 'relationship',
              relationTo: 'achievement-groups',
              admin: note('group'),
            },
            {
              name: 'order',
              label: 'Orden en el metalogro',
              type: 'number',
              access: lockedOnceSet('order'),
              admin: dofusDbNote('achievement', 'order', panelStrings.locks.order),
            },
            {
              name: 'quests',
              label: 'Misiones',
              labels: { singular: 'Misión', plural: 'Misiones' },
              type: 'array',
              admin: {
                ...note('quests'),
                initCollapsed: true,
                components: {
                  ...note('quests').components,
                  // La lista de misiones y las vías las edita un solo componente: la ruta del logro
                  // (src/components/admin/achievement-route/QuestRoute.tsx).
                  Field: '/components/admin/achievement-route/QuestRoute#QuestRoute',
                  ...rowLabel('RelationRowLabel', {
                    singular: panelStrings.rowLabels.quest,
                    textField: 'name',
                    relationField: 'quests',
                    relationTo: 'quests',
                  }),
                },
              },
              fields: [
                { name: 'name', label: 'Nombre', type: 'text', localized: true },
                {
                  name: 'quests',
                  label: 'Misiones de DofusDB',
                  type: 'relationship',
                  relationTo: 'quests',
                  hasMany: true,
                  admin: {
                    description:
                      'Varias son alternativas: se hace una (la misión de clase, o la de cada ' +
                      'vía si el logro tiene «Vías»).',
                  },
                },
              ],
            },
            {
              // Las reparte splitPaths (src/lib/achievements/page.ts).
              name: 'paths',
              label: 'Vías',
              labels: { singular: 'Vía', plural: 'Vías' },
              type: 'array',
              maxRows: 4,
              validate: validatePaths,
              admin: {
                description: achievementStrings.admin.pathsDescription,
                // Se editan dentro de QuestRoute, bajo las misiones; este campo no se pinta.
                components: {
                  Field: '/components/admin/achievement-route/HiddenField#HiddenField',
                },
              },
              fields: [
                { name: 'name', label: 'Nombre', type: 'text', localized: true, required: true },
              ],
            },
            {
              // Lo que calcula la página si queda vacío (src/lib/achievements/page.ts).
              name: 'prerequisites',
              label: 'Prerrequisitos',
              labels: { singular: 'Prerrequisito', plural: 'Prerrequisitos' },
              type: 'array',
              admin: {
                description: achievementStrings.admin.prerequisitesDescription,
                initCollapsed: true,
                components: rowLabel('RelationRowLabel', {
                  singular: panelStrings.rowLabels.prerequisite,
                  textField: 'text',
                  relationField: 'guide',
                  relationTo: 'quest-guides',
                }),
              },
              fields: [
                { name: 'text', label: 'Texto', type: 'text', required: true, localized: true },
                {
                  name: 'guide',
                  label: 'Guía que enlaza',
                  type: 'relationship',
                  relationTo: 'quest-guides',
                },
              ],
            },
          ],
        },
        {
          label: achievementStrings.admin.tabs.text,
          fields: [
            {
              name: 'intro',
              label: 'Entrada',
              type: 'richText',
              localized: true,
              editor: proseEditor,
              admin: {
                description:
                  'Texto antes de las misiones. Opcional. Admite vídeos de YouTube: «+» o «/», Vídeo.',
              },
            },
            {
              name: 'outro',
              label: 'Cierre',
              type: 'richText',
              localized: true,
              editor: proseEditor,
              admin: {
                description:
                  'Texto después de las misiones. Opcional. Admite vídeos de YouTube: «+» o «/», Vídeo.',
              },
            },
          ],
        },
        {
          label: achievementStrings.admin.tabs.rewards,
          fields: [
            { name: 'points', label: 'Puntos', type: 'number', admin: note('points') },
            {
              name: 'rewards',
              label: 'Recompensas',
              type: 'group',
              admin: { description: 'Para un personaje de nivel 200, como en tus páginas.' },
              fields: [
                {
                  name: 'experience',
                  label: 'Experiencia',
                  type: 'number',
                  admin: note('experience'),
                },
                { name: 'kamas', label: 'Kamas', type: 'number', admin: note('kamas') },
                {
                  name: 'items',
                  label: 'Objetos',
                  labels: { singular: 'Objeto', plural: 'Objetos' },
                  type: 'array',
                  admin: note('items'),
                  fields: [
                    {
                      name: 'item',
                      label: 'Objeto',
                      type: 'relationship',
                      relationTo: 'items',
                      required: true,
                      admin: { components: itemPickerComponents },
                    },
                    { name: 'quantity', label: 'Cantidad', type: 'number', required: true, min: 1 },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
    {
      // Lo último que escribió la importación de la prosa de Torre en la entrada y el cierre:
      // al repetirla, un campo que ya no coincide lo cambió Torre y no se toca
      // (scripts/import/achievements/load-prose.ts). La copia es del editor que la hace.
      name: 'importSnapshot',
      type: 'json',
      access: importMarkerAccess,
      hooks: { beforeDuplicate: [clearOnDuplicate] },
      admin: { hidden: true },
    },
    {
      // Columna «Misiones con guía» de la lista (S6): no guarda nada ni sale en el formulario.
      name: 'guideCoverage',
      label: achievementStrings.editor.columns.coverageLabel,
      type: 'ui',
      admin: {
        components: { Cell: '/components/admin/list-cells/ListCells#GuideCoverageCell' },
      },
    },
    // «Actualizado el»: cuándo publicó Torre un cambio del contenido (D-03).
    contentDateField,
  ]),
}
