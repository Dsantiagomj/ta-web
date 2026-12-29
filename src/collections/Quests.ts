import type { CollectionConfig, Field } from 'payload'

import { correctableAccess, withTorreCorrection } from './torre-correction'
import { foldTechnical } from './field-tabs'
import { panelStrings } from '../lib/admin/strings'
import { gameDataStrings } from '../lib/game-data/strings'

const t = gameDataStrings.quest

/** De solo lectura, como el resto de lo que trae DofusDB (los campos de un desplegable no pasan por withTorreCorrection). */
function readOnly(field: Field): Field {
  if (!('name' in field)) return field
  return { ...field, admin: { ...field.admin, readOnly: true } } as Field
}

/** Un desplegable cerrado dentro de una fila o un grupo: solo coloca campos, no cambia lo guardado. */
function rawFold(label: string, fields: Field[]): Field {
  return { type: 'collapsible', label, admin: { initCollapsed: true }, fields }
}

export const questsAccess = correctableAccess

/** Una lista de filas { <relación>, cantidad }, para objetos y monstruos. */
function quantities(name: string, label: string, relation: 'item' | 'monster'): Field {
  return {
    name,
    label,
    labels:
      relation === 'item'
        ? { singular: 'Objeto', plural: 'Objetos' }
        : { singular: 'Monstruo', plural: 'Monstruos' },
    type: 'array',
    fields: [
      {
        name: relation,
        label: relation === 'item' ? 'Objeto' : 'Monstruo',
        type: 'relationship',
        relationTo: relation === 'item' ? 'items' : 'monsters',
        required: true,
      },
      { name: 'quantity', label: 'Cantidad', type: 'number', required: true },
    ],
  }
}

// Listas de IDs de DofusDB: un número con hasMany se valida y se tipa como number[].
function dofusIds(name: string, label: string): Field {
  return { name, label, type: 'number', hasMany: true }
}

// Misiones de DofusDB. Torre las elige desde las guías con campos de relación.
const questsWithCorrection: CollectionConfig = withTorreCorrection(
  {
    slug: 'quests',
    labels: { singular: 'Misión del juego', plural: 'Misiones del juego' },
    admin: {
      useAsTitle: 'name',
      group: panelStrings.groups.gameData,
      hideAPIURL: true,
      defaultColumns: ['name', 'dofusId', 'levelMin'],
    },
    fields: [
      {
        name: 'name',
        label: 'Nombre',
        type: 'text',
        required: true,
        localized: true,
      },
      { name: 'levelMin', label: 'Nivel mínimo', type: 'number' },
      { name: 'levelMax', label: 'Nivel máximo', type: 'number' },
      {
        name: 'repeats',
        label: 'Se repite',
        type: 'select',
        options: [
          { label: 'Cada día', value: 'daily' },
          { label: 'Cada semana', value: 'weekly' },
        ],
        admin: { description: 'La guía lo dice en su cabecera: «Diaria» o «Semanal».' },
      },
      {
        name: 'prerequisites',
        label: 'Prerrequisitos',
        type: 'relationship',
        relationTo: 'quests',
        hasMany: true,
        admin: {
          description: 'Misiones que hay que terminar antes.',
        },
      },
      {
        name: 'zone',
        label: 'Zona',
        type: 'text',
        localized: true,
        admin: { description: 'El área del mapa de inicio, como Astrub.' },
      },
      {
        name: 'achievement',
        label: 'Logro',
        type: 'group',
        admin: { description: 'El logro de la misión y su posición en él.' },
        fields: [
          { name: 'dofusId', label: 'ID en el juego', type: 'number' },
          { name: 'name', label: 'Nombre', type: 'text', localized: true },
          { name: 'slug', label: 'Dirección del logro', type: 'text' },
          { name: 'position', label: 'Posición', type: 'number' },
          { name: 'total', label: 'Misiones del logro', type: 'number' },
        ],
      },
      {
        name: 'rewards',
        label: 'Recompensas',
        type: 'group',
        admin: {
          description: 'Para un personaje de nivel 200, como en las guías de Torre.',
        },
        fields: [
          { name: 'experience', label: 'Experiencia', type: 'number' },
          {
            name: 'experienceMin',
            label: 'Experiencia en el nivel óptimo',
            type: 'number',
            admin: { description: 'El principio del rango de XP que enseña la guía.' },
          },
          { name: 'kamas', label: 'Kamas', type: 'number' },
          quantities('items', 'Objetos', 'item'),
          rawFold(t.rawRewards, [
            dofusIds('emoteIds', 'IDs de emotes'),
            dofusIds('spellIds', 'IDs de hechizos'),
            dofusIds('titleIds', 'IDs de títulos'),
            dofusIds('jobIds', 'IDs de oficios'),
          ]),
          {
            name: 'byLevel',
            label: 'Por nivel',
            labels: { singular: 'Tramo', plural: 'Tramos' },
            type: 'array',
            admin: {
              description:
                'Lo que da según el nivel del personaje, cuando cambia (misiones de evento). La XP y los kamas son los del nivel más alto del tramo.',
            },
            fields: [
              { name: 'levelMin', label: 'Desde el nivel', type: 'number', required: true },
              { name: 'levelMax', label: 'Hasta el nivel', type: 'number', required: true },
              { name: 'experience', label: 'Experiencia', type: 'number' },
              { name: 'kamas', label: 'Kamas', type: 'number' },
              quantities('items', 'Objetos', 'item'),
            ],
          },
        ],
      },
      {
        name: 'needs',
        label: 'Necesitarás',
        type: 'group',
        admin: {
          description: 'Sacado de need.items y de los objetivos de las etapas en el juego.',
        },
        fields: [
          quantities('items', 'Objetos', 'item'),
          quantities('monsters', 'Monstruos', 'monster'),
          {
            name: 'walksMaps',
            label: 'Caminar mapas',
            type: 'checkbox',
            admin: { description: 'Algún objetivo pide descubrir un mapa o una zona.' },
          },
        ],
      },
      {
        name: 'stages',
        label: 'Etapas',
        type: 'array',
        admin: {
          description:
            'Las etapas del juego con sus objetivos, en el orden del checklist. El progreso de una misión cuenta objetivos en este orden.',
        },
        fields: [
          { name: 'name', label: 'Nombre', type: 'text', localized: true },
          rawFold(t.rawStage, [
            { name: 'dofusId', label: 'ID en el juego', type: 'number', required: true },
          ]),
          {
            name: 'objectives',
            label: 'Objetivos',
            type: 'array',
            fields: [
              {
                name: 'kind',
                label: 'Tipo',
                type: 'select',
                required: true,
                options: [
                  { label: 'Libre', value: 'free' },
                  { label: 'Hablar con un PNJ', value: 'npc' },
                  { label: 'Entregar', value: 'bring' },
                  { label: 'Enseñar un objeto', value: 'show' },
                  { label: 'Pelear', value: 'fight' },
                  { label: 'Descubrir un mapa o una zona', value: 'map' },
                  { label: 'Fabricar', value: 'craft' },
                ],
              },
              { name: 'quantity', label: 'Cantidad', type: 'number' },
              rawFold(t.rawObjective, [
                { name: 'dofusId', label: 'ID en el juego', type: 'number', required: true },
                {
                  name: 'text',
                  label: 'Texto',
                  type: 'text',
                  localized: true,
                  admin: {
                    description:
                      'Tal cual lo da el juego, con marcas como {npc,2646} sin resolver.',
                  },
                },
                { name: 'npcId', label: 'ID del PNJ', type: 'number' },
                { name: 'monsterId', label: 'ID del monstruo', type: 'number' },
                { name: 'itemId', label: 'ID del objeto', type: 'number' },
                { name: 'mapId', label: 'ID del mapa', type: 'number' },
                { name: 'x', label: 'X', type: 'number' },
                { name: 'y', label: 'Y', type: 'number' },
                { name: 'subAreaId', label: 'ID de la subzona', type: 'number' },
              ]),
            ],
          },
        ],
      },
      foldTechnical(
        t.rawDetail,
        (
          [
            {
              name: 'dofusId',
              label: 'ID en el juego',
              type: 'number',
              required: true,
              unique: true,
              index: true,
            },
            { name: 'categoryId', label: 'ID de categoría en el juego', type: 'number' },
            {
              name: 'startCriterion',
              label: 'Criterio de inicio',
              type: 'text',
              admin: {
                // Se guarda tal cual para calcular datos derivados más adelante.
                description: 'Criterio en bruto del juego, como Ps=1&Pa=1&PL>29&Qf=55.',
              },
            },
            {
              // DofusDB puede dar varias, por ejemplo una por clase.
              name: 'startPositions',
              label: 'Posiciones de inicio',
              type: 'array',
              fields: [
                { name: 'npcId', label: 'ID del PNJ', type: 'number' },
                { name: 'npcName', label: 'Nombre del PNJ', type: 'text', localized: true },
                { name: 'mapId', label: 'ID del mapa', type: 'number' },
                { name: 'x', label: 'X', type: 'number' },
                { name: 'y', label: 'Y', type: 'number' },
                {
                  name: 'subAreaId',
                  label: 'ID de la subzona',
                  type: 'number',
                  admin: { description: 'La subzona del mapa: de ella sale el fondo de la guía.' },
                },
              ],
            },
            {
              name: 'refreshedAt',
              label: 'Actualizada el',
              type: 'date',
              admin: {
                description: 'La pone el script de refresco.',
              },
            },
          ] as Field[]
        ).map(readOnly),
      ),
    ],
  },
  { level: true, image: false },
)

const SAYS = '/components/game-data-admin/DofusDbSays#DofusDbSays'

// El aviso va arriba del todo, «Tu corrección» justo debajo (torre-correction.ts la pone la
// primera de lo que pasamos), cada campo de la corrección dice lo que trae DofusDB y «Dónde se
// usa» va en el lateral. Solo colocan y explican: no cambian lo guardado.
export const Quests: CollectionConfig = {
  ...questsWithCorrection,
  fields: [
    readOnly({
      name: 'dofusDbNote',
      type: 'ui',
      admin: {
        components: {
          Field: {
            path: '/components/admin/PanelNote#PanelNote',
            clientProps: { title: t.noteTitle, text: t.noteText },
          },
        },
      },
    }),
    ...questsWithCorrection.fields.map((field): Field => {
      if (!('name' in field) || field.name !== 'correction' || field.type !== 'group') return field
      return {
        ...field,
        fields: field.fields.map((inner): Field => {
          if (!('name' in inner) || (inner.name !== 'name' && inner.name !== 'level')) return inner
          const help = (inner.admin as { description?: string } | undefined)?.description
          return {
            ...inner,
            admin: {
              ...inner.admin,
              components: {
                ...inner.admin?.components,
                Description: { path: SAYS, clientProps: { field: inner.name, help } },
              },
            },
          } as Field
        }),
      }
    }),
    readOnly({
      name: 'whereUsed',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/components/game-data-admin/WhereUsed#WhereUsed' },
      },
    }),
  ],
}
