import type { CollectionConfig } from 'payload'

import { achievementStrings, type GroupSection } from '../lib/achievements/strings'
import { fillAchievementGroup } from './achievement-autofill'
import {
  dofusDbFill,
  linkedNameValidator,
  linkedSlugValidator,
  stateField,
} from './achievement-fields'
import { foldTechnical } from './field-tabs'
import { refuseReferencedDelete } from './delete-guard'
import {
  clearOnDuplicate,
  isAdmin,
  isPanelUser,
  lockedOnceSet,
  readPublishedOrAll,
} from './editorial-access'
import { achievementGroupsRevalidation } from './revalidate-guides'
import { copySlugOnDuplicate, rejectSharedSlug } from './root-slug'
import { SLUG_LABEL, slugAdmin } from './slug-field'
import { panelStrings } from '../lib/admin/strings'
import { withPublishStatus } from '../lib/admin/live-preview'

const SECTIONS: GroupSection[] = ['stories', 'zones', 'seasonal']
const g = achievementStrings.groupPanel

// Los metalogros del índice de Torre (/metalogros): una zona o historia del juego que agrupa
// logros, casi siempre una categoría de DofusDB. Lo vacío se rellena con DofusDB al crearlo,
// al cambiar de categoría o con el botón «Rellenar con datos del juego».
export const AchievementGroups: CollectionConfig = {
  slug: 'achievement-groups',
  labels: { singular: 'Metalogro', plural: 'Metalogros' },
  admin: {
    useAsTitle: 'name',
    group: panelStrings.groups.content,
    hideAPIURL: true,
    defaultColumns: ['name', 'section', 'order', 'state', '_status', 'updatedAt'],
    listSearchableFields: ['name', 'slug'],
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
    beforeValidate: [fillAchievementGroup, rejectSharedSlug('achievement-groups')],
    // Un borrador no caduca nada; publicar, despublicar o cambiar lo publicado sí.
    beforeChange: [achievementGroupsRevalidation.beforeChange],
    afterChange: [achievementGroupsRevalidation.afterChange],
    // No se borra un metalogro que tiene páginas de logro (A-17).
    beforeDelete: [refuseReferencedDelete('achievement-groups')],
    afterDelete: [achievementGroupsRevalidation.afterDelete],
  },
  fields: withPublishStatus([
    {
      name: 'docContext',
      label: g.kind,
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '/components/admin/DocContext#DocContext',
            clientProps: {
              kind: g.kind,
              where: g.where,
              // Un metalogro no tiene /<slug>: su ancla (/metalogros#astrub) no llega al servidor.
              shows: [{ text: '/metalogros', path: '/metalogros' }],
            },
          },
        },
      },
    },
    {
      // Una vez, en lugar de una nota en cada campo (S2).
      name: 'dofusDbBanner',
      label: g.bannerTitle,
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '/components/admin/PanelNote#PanelNote',
            clientProps: { title: g.bannerTitle, text: g.bannerText },
          },
        },
      },
    },
    {
      // Lo primero de un metalogro nuevo: su categoría rellena el nombre y la sección.
      name: 'category',
      label: 'Categoría del juego',
      type: 'relationship',
      relationTo: 'achievement-categories',
      unique: true,
      hooks: { beforeDuplicate: [clearOnDuplicate] },
      access: lockedOnceSet('category'),
      admin: dofusDbFill(
        'group',
        `${achievementStrings.admin.categoryDescription} ${panelStrings.locks.dofusDb}`,
      ),
    },
    {
      type: 'collapsible',
      label: g.readTitle,
      admin: { description: g.readHelp },
      fields: [
        {
          name: 'name',
          label: 'Nombre',
          type: 'text',
          required: true,
          localized: true,
          validate: linkedNameValidator('category'),
        },
        {
          name: 'intro',
          label: 'Entrada',
          type: 'richText',
          localized: true,
          admin: { description: 'Texto antes de los logros. Opcional.' },
        },
        {
          name: 'guides',
          label: 'Otras guías',
          type: 'relationship',
          relationTo: 'quest-guides',
          hasMany: true,
          admin: {
            description:
              'Guías que no son de ningún logro, en este orden. Un metalogro puede tener solo ' +
              'guías (Misiones de templo).',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: g.cardTitle,
      admin: { description: g.cardHelp },
      fields: [
        {
          name: 'section',
          label: g.sectionLabel,
          type: 'select',
          options: SECTIONS.map((value) => ({ value, label: achievementStrings.sections[value] })),
          admin: {
            description: g.sectionDescription,
            components: {
              Field: {
                path: '/components/admin/OptionCards#OptionCards',
                clientProps: { cards: g.sectionCards },
              },
            },
          },
        },
        {
          // Un PNJ o un monstruo: el arte de la tarjeta del índice. Por defecto, quien da la
          // primera misión del primer logro.
          name: 'representative',
          label: g.representativeLabel,
          type: 'relationship',
          relationTo: ['npcs', 'monsters'],
          admin: { description: g.representativeDescription },
        },
        {
          name: 'tilePreview',
          label: g.previewTitle,
          type: 'ui',
          admin: { components: { Field: '/components/metalogro-admin/TilePreview#TilePreview' } },
        },
      ],
    },
    foldTechnical(g.technicalDetail, [
      {
        name: 'order',
        label: 'Orden',
        type: 'number',
        access: lockedOnceSet('order'),
        admin: {
          description: panelStrings.locks.order,
          // Solo «Misiones generales e historias» se ordena por este número (metalogrosIndexView).
          placeholder: g.orderPlaceholder,
        },
      },
    ]),
    {
      // En la barra lateral, como en las demás colecciones: es obligatoria.
      name: 'slug',
      label: SLUG_LABEL,
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: linkedSlugValidator('category'),
      hooks: { beforeDuplicate: [copySlugOnDuplicate] },
      admin: slugAdmin(
        'La de tu web: metalogro-astrub. El metalogro se abre en su panel del índice.',
        'metalogro',
      ),
    },
    stateField,
  ]),
}
